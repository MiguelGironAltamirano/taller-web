import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import type { RequestSummary } from '../../shared/api/types'
import { server } from '../../test/msw-server'
import { fetchAllRequestRows } from './api'

const summary = (id: number): RequestSummary => ({
  code: `SOL-2026-${String(id).padStart(6, '0')}`,
  categoryName: 'Electricidad', locationName: 'Aula 1', priorityName: 'Alta', status: 'REGISTRADA',
  createdAt: '2026-12-01T12:00:00Z', dueAt: '2026-12-02T12:00:00Z', overdue: false,
  description: 'Reparar el enchufe del aula', requesterName: 'Solicitante', areaName: 'Mantenimiento',
  technicianName: null, facultyName: 'Ingeniería', pavilionName: 'A', roomName: 'Aula 1',
})

describe('Colecciones completas de solicitudes', () => {
  it('exporta más de dos páginas y mantiene los filtros en cada consulta', async () => {
    const rows = Array.from({ length: 1003 }, (_, i) => summary(i + 1))
    const calls: URLSearchParams[] = []
    server.use(http.get('*/api/v1/requests', ({ request }) => {
      const params = new URL(request.url).searchParams
      calls.push(params)
      const page = Number(params.get('page') ?? 0)
      const size = Number(params.get('size'))
      return HttpResponse.json({ items: rows.slice(page * size, (page + 1) * size), page, size, total: rows.length, totalPages: 3 })
    }))

    const result = await fetchAllRequestRows({ categoryId: 7, status: ['REGISTRADA'], q: 'enchufe', sort: 'oldest', page: 9, size: 10 })

    expect(result.rows).toHaveLength(1003)
    expect(result.rows.at(-1)?.code).toBe('SOL-2026-001003')
    expect(result.total).toBe(1003)
    expect(calls.map((p) => p.get('page'))).toEqual(['0', '1', '2'])
    expect(calls.every((p) => p.get('size') === '500' && p.get('categoryId') === '7'
      && p.get('status') === 'REGISTRADA' && p.get('q') === 'enchufe' && p.get('sort') === 'oldest')).toBe(true)
  })

  it('no entrega una colección parcial si falla una página posterior', async () => {
    server.use(http.get('*/api/v1/requests', ({ request }) => {
      const page = Number(new URL(request.url).searchParams.get('page') ?? 0)
      return page === 0
        ? HttpResponse.json({ items: Array.from({ length: 500 }, (_, i) => summary(i)), page, size: 500, total: 501, totalPages: 2 })
        : HttpResponse.json({ detail: 'No disponible', status: 503 }, { status: 503, headers: { 'Content-Type': 'application/problem+json' } })
    }))
    await expect(fetchAllRequestRows({})).rejects.toThrow()
  })

  it('rechaza resultados inconsistentes si la colección cambia al recorrer las páginas', async () => {
    server.use(http.get('*/api/v1/requests', ({ request }) => {
      const page = Number(new URL(request.url).searchParams.get('page') ?? 0)
      return HttpResponse.json({
        items: page === 0 ? Array.from({ length: 500 }, (_, i) => summary(i)) : [summary(499)],
        page, size: 500, total: 501, totalPages: 2,
      })
    }))
    await expect(fetchAllRequestRows({})).rejects.toThrow('cambiaron')
  })

  it('no continúa consultando si se cancela la operación', async () => {
    let calls = 0
    server.use(http.get('*/api/v1/requests', () => {
      calls++
      return HttpResponse.json({ items: [], page: 0, size: 500, total: 0, totalPages: 0 })
    }))
    const controller = new AbortController()
    controller.abort()
    await expect(fetchAllRequestRows({}, controller.signal)).rejects.toThrow()
    expect(calls).toBe(0)
  })

  it('acepta una colección vacía sin pedir páginas adicionales', async () => {
    let calls = 0
    server.use(http.get('*/api/v1/requests', () => {
      calls++
      return HttpResponse.json({ items: [], page: 0, size: 500, total: 0, totalPages: 0 })
    }))
    expect(await fetchAllRequestRows({})).toEqual({ rows: [], total: 0 })
    expect(calls).toBe(1)
  })
})
