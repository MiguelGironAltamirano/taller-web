import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ApiError, apiDelete, apiGet, apiPost, apiPut, type QueryParams } from '../../shared/api/client'
import {
  notificationsKey,
  requestCountsKey,
  requestDetailKey,
  requestListKey,
  requestDraftKey,
  requestPageKey,
  requestsKey,
} from '../../shared/api/keys'
import { statusToState, toRequestDetail, toRequestRow } from '../../shared/api/mappers'
import {
  MAX_REQUEST_PAGE_SIZE,
  type CreateRequestBody,
  type Page,
  type RequestCounts,
  type RequestDraft,
  type RequestDraftFields,
  type RequestDetail,
  type RequestListQuery,
  type RequestSummary,
} from '../../shared/api/types'
import { actionsFromTransitions } from '../workflow'

/** `status` viaja como lista separada por comas (el servidor también acepta el parámetro repetido). */
export function toQueryParams(query: RequestListQuery): QueryParams {
  const { status, ...rest } = query
  return { ...rest, status: status?.length ? status.join(',') : undefined }
}

const fetchPage = (query: RequestListQuery, signal?: AbortSignal) => apiGet<Page<RequestSummary>>('/requests', toQueryParams(query), signal)

/** Sequential bounded requests avoid flooding the API. Never cache or export a partial collection. */
async function fetchCollection(query: RequestListQuery, signal?: AbortSignal): Promise<Page<RequestSummary>> {
  const params = { ...query, page: 0, size: MAX_REQUEST_PAGE_SIZE }
  const first = await fetchPage(params, signal)
  const items = [...first.items]
  const codes = new Set(items.map((item) => item.code))
  const changed = () => new ApiError(409, 'Conflict', 'Las solicitudes cambiaron mientras se cargaban. Inténtalo de nuevo.')
  const pages = Math.ceil(first.total / MAX_REQUEST_PAGE_SIZE)

  for (let page = 1; page < pages; page++) {
    const next = await fetchPage({ ...params, page }, signal)
    if (next.total !== first.total || next.page !== page || next.items.length === 0) throw changed()
    for (const item of next.items) {
      if (codes.has(item.code)) throw changed()
      codes.add(item.code)
      items.push(item)
    }
  }
  if (items.length !== first.total || codes.size !== first.total) throw changed()
  return { items, page: 0, size: items.length, total: items.length, totalPages: items.length ? 1 : 0 }
}

/**
 * Todo lo visible para el usuario, recorriendo páginas de hasta 500, para las vistas que agregan:
 * Inicio, calendario, reportes y el panel "Requieren tu atención". La bandeja paginada usa `useRequestPage`.
 */
export function useRequestRows() {
  return useQuery({
    queryKey: requestListKey,
    queryFn: ({ signal }) => fetchCollection({}, signal),
    select: (page) => page.items.map(toRequestRow),
    refetchInterval: 30_000,
  })
}

/**
 * Una página de la bandeja filtrada, ordenada y paginada en el servidor. Sin `query` no consulta (la combinación
 * de filtros no puede devolver nada o falta un dato del catálogo). Mantiene la página anterior mientras llega la
 * siguiente para que la tabla no parpadee.
 */
export function useRequestPage(query: RequestListQuery | undefined, allPages = false) {
  return useQuery({
    queryKey: [...requestPageKey(query ?? {}), allPages ? 'collection' : 'page'],
    queryFn: ({ signal }) => allPages ? fetchCollection(query!, signal) : fetchPage(query!, signal),
    enabled: query !== undefined,
    placeholderData: keepPreviousData,
    select: (page) => ({ ...page, items: page.items.map(toRequestRow) }),
  })
}

/** Exportación completa con los mismos filtros, sin aumentar el límite de página de la API. */
export async function fetchAllRequestRows(query: RequestListQuery, signal?: AbortSignal) {
  const page = await fetchCollection(query, signal)
  return { rows: page.items.map(toRequestRow), total: page.total }
}

/** Contadores de la bandeja (total, vencidas y por estado) sobre todo lo visible para el usuario. */
export function useRequestCounts() {
  return useQuery({
    queryKey: requestCountsKey,
    queryFn: () => apiGet<RequestCounts>('/requests/counts'),
  })
}

export function useRequestDetail(code: string | undefined) {
  return useQuery({
    queryKey: requestDetailKey(code ?? ''),
    queryFn: () => apiGet<RequestDetail>(`/requests/${code}`),
    select: (detail) => {
      const view = toRequestDetail(detail)
      // El contrato solo define `allowedTransitions`: si el servidor no envía las acciones de la interfaz
      // (`allowedActions`, extensión), se derivan de las transiciones que sí permite.
      if (detail.allowedActions) return view
      const allowed = detail.allowedTransitions.map(statusToState)
      return { ...view, allowedActions: actionsFromTransitions(view.state, allowed) }
    },
    enabled: Boolean(code),
    retry: false,
  })
}

export function useCreateRequest() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (body: CreateRequestBody) => apiPost<RequestDetail>('/requests', body),
    onSuccess: () => {
      client.invalidateQueries({ queryKey: requestsKey })
      client.invalidateQueries({ queryKey: notificationsKey })
      // Registrar la solicitud descarta el borrador en el servidor.
      client.setQueryData(requestDraftKey, null)
    },
  })
}

/** El borrador de «Nueva solicitud» del solicitante, o `null` si no tiene (`204`). */
export function useRequestDraft(enabled = true) {
  return useQuery({
    queryKey: requestDraftKey,
    queryFn: async () => (await apiGet<RequestDraft | undefined>('/me/request-draft')) ?? null,
    enabled,
    staleTime: 0,
  })
}

/** Guarda el borrador; uno vacío lo elimina (el servidor responde `204`). */
export function useSaveRequestDraft() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: async (fields: RequestDraftFields) => (await apiPut<RequestDraft | undefined>('/me/request-draft', fields)) ?? null,
    onSuccess: (draft) => client.setQueryData(requestDraftKey, draft),
  })
}

export function useDiscardRequestDraft() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: () => apiDelete('/me/request-draft'),
    onSuccess: () => client.setQueryData(requestDraftKey, null),
  })
}
