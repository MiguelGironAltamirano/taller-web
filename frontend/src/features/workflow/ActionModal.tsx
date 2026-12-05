import { zodResolver } from '@hookform/resolvers/zod'
import { useQueryClient } from '@tanstack/react-query'
import { useMemo } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { ApiError, apiPost } from '../../shared/api/client'
import { errorMessage } from '../../shared/api/errors'
import { useCatalogs } from '../../shared/api/catalogs'
import { QueryErrorState } from '../../shared/api/QueryErrorState'
import { notificationsKey, requestsKey } from '../../shared/api/keys'
import type { RequestStatus } from '../../shared/api/types'
import type { Priority, WorkflowActionId } from '../../shared/domain'
import { dateLong } from '../../shared/lib/format'
import { Alert, Button, Field, Modal, ModalActions, Select, Textarea, useToast } from '../../shared/ui'
import { useTechnicians, useWorkflowAction } from './api'
import { ACTION_CONFIG } from './lib/transitions'
import { actionSchema, toApiCall, type ActionValues } from './schemas/action'

/** Lo mínimo que necesita una acción de flujo; lo cumplen tanto las filas como el detalle. */
export type ActionTarget = {
  code: string
  area: string
  priority: Priority
  technician: string | null
  createdAt: number
}

type Props = { action: WorkflowActionId; target: ActionTarget; restoreTo?: RequestStatus; onClose: () => void }

/** Diálogo de confirmación de una acción de flujo (asignar, reasignar, prioridad, cerrar, resolver…). */
export function ActionModal({ action, target, restoreTo, onClose }: Props) {
  const config = ACTION_CONFIG[action]
  const toast = useToast()
  const client = useQueryClient()
  const catalogQuery = useCatalogs()
  const catalogs = catalogQuery.data
  const areaId = catalogs?.areas.find((a) => a.name === target.area)?.id
  const technicians = useTechnicians(config.needTech ? areaId : undefined)
  const run = useWorkflowAction(target.code)

  const initialPriority = String(catalogs?.priorities.find((p) => p.name === target.priority)?.id ?? '')
  const schema = useMemo(() => actionSchema(config), [config])
  const {
    register,
    handleSubmit,
    control,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<ActionValues>({
    resolver: zodResolver(schema),
    values: { technicianId: '', priorityId: initialPriority, reason: '' },
    // Al llegar los catálogos cambia la prioridad inicial y el formulario se actualiza: sin esto, se borraba lo que
    // la persona ya había escrito (el motivo) si lo escribía antes de que terminaran de cargar.
    resetOptions: { keepDirtyValues: true },
  })

  const chosenId = useWatch({ control, name: 'priorityId' })
  const chosenPriority = catalogs?.priorities.find((p) => String(p.id) === chosenId)
  const newDue = chosenPriority ? dateLong(target.createdAt + chosenPriority.slaHours * 3_600_000) : ''
  const techOptions = (technicians.data ?? []).filter((t) => t.fullName !== target.technician)
  const needsCatalogs = config.needTech || config.needPrio
  const catalogsUnavailable = needsCatalogs && (!catalogs || catalogQuery.isError)
  const techniciansUnavailable = config.needTech && (!technicians.isSuccess || technicians.isFetching)

  /** «Deshacer» de la cancelación: la restaura al estado que tenía. Corre aunque el diálogo ya se haya cerrado. */
  const undoCancel = async (to: RequestStatus) => {
    try {
      await apiPost(`/requests/${target.code}/transitions`, { to })
      toast('La solicitud volvió al estado que tenía.', { title: 'Cancelación deshecha' })
    } catch (e) {
      toast(errorMessage(e, 'No pudimos deshacer la cancelación. Restáurala desde su detalle.'), { tone: 'error' })
    } finally {
      void client.invalidateQueries({ queryKey: requestsKey })
      void client.invalidateQueries({ queryKey: notificationsKey })
    }
  }

  const onSubmit = handleSubmit(async (values) => {
    try {
      await run.mutateAsync(toApiCall(action, values, restoreTo))
      if (action === 'cancel' && restoreTo) {
        toast('Puedes restaurarla durante 7 días desde su detalle.', {
          title: 'Solicitud cancelada',
          action: { label: 'Deshacer', onClick: () => void undoCancel(restoreTo) },
        })
      } else if (action === 'restore') {
        toast('Volvió al estado que tenía y su plazo se corrió lo que estuvo cancelada.', { title: 'Solicitud restaurada' })
      } else {
        toast(`${config.title}: listo. Historial y notificación actualizados.`)
      }
      onClose()
    } catch (e) {
      if (e instanceof ApiError && e.status === 409) {
        // Otro usuario cambió la solicitud antes: se avisa y se refresca para mostrar su estado actual.
        toast('Otra persona actualizó esta solicitud mientras la revisabas. Ya ves su estado actual.', {
          tone: 'error',
          title: 'La solicitud cambió',
        })
        await client.invalidateQueries({ queryKey: requestsKey })
        onClose()
        return
      }
      if (e instanceof ApiError && e.fieldErrors) {
        const f = e.fieldErrors
        if (f.technicianId) setError('technicianId', { message: f.technicianId })
        if (f.reason) setError('reason', { message: f.reason })
        if (f.priorityId) setError('priorityId', { message: f.priorityId })
      }
      setError('root', { message: errorMessage(e, 'No pudimos completar la acción.') })
    }
  })

  return (
    <Modal open onClose={onClose} title={config.title} subtitle={target.code} onSubmit={onSubmit}>
      {config.message && <div className="text-muted">{config.message}</div>}
      {needsCatalogs && catalogQuery.isError && <QueryErrorState what="los catálogos" query={catalogQuery} compact />}
      {config.needTech && technicians.isError && <QueryErrorState what="los técnicos del área" query={technicians} compact />}
      {needsCatalogs && catalogQuery.isPending && <p role="status">Cargando catálogos…</p>}
      {config.needTech && areaId !== undefined && technicians.isFetching && <p role="status">Cargando técnicos…</p>}
      {config.needTech && (
        <Field label="Técnico del área" error={errors.technicianId?.message}>
          {(a) => (
            <Select {...a} disabled={!!catalogsUnavailable || !!techniciansUnavailable} invalid={!!errors.technicianId} {...register('technicianId')}>
              <option value="">Selecciona un técnico</option>
              {techOptions.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.fullName}
                  {t.activeRequests !== undefined && ` · ${t.activeRequests} solicitudes activas`}
                </option>
              ))}
            </Select>
          )}
        </Field>
      )}
      {config.needPrio && (
        <Field label="Nueva prioridad" error={errors.priorityId?.message} hint={newDue && `Nuevo vencimiento: ${newDue}`}>
          {(a) => (
            <Select {...a} disabled={!!catalogsUnavailable} invalid={!!errors.priorityId} {...register('priorityId')}>
              {(catalogs?.priorities ?? []).map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} · {p.slaHours} h
                </option>
              ))}
            </Select>
          )}
        </Field>
      )}
      {config.needReason && (
        <Field label={config.reasonLabel ?? 'Motivo'} error={errors.reason?.message}>
          {(a) => <Textarea {...a} rows={3} invalid={!!errors.reason} {...register('reason')} />}
        </Field>
      )}
      {errors.root && <Alert>{errors.root.message}</Alert>}
      <ModalActions>
        {/* «Cancelar» junto a «Cancelar solicitud» confundiría: aquí el botón para salir dice «Volver». */}
        <Button onClick={onClose}>{action === 'cancel' ? 'Volver' : 'Cancelar'}</Button>
        <Button type="submit" variant={config.danger ? 'danger' : 'primary'} loading={isSubmitting} disabled={!!catalogsUnavailable || !!techniciansUnavailable}>
          {config.cta}
        </Button>
      </ModalActions>
    </Modal>
  )
}
