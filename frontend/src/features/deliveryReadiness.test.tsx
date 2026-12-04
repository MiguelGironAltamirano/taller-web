import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { beforeEach, expect, it } from 'vitest'
import { getDb } from '../mocks/db'
import { handlers, resetMockData } from '../mocks/handlers'
import { tokenFor } from '../mocks/http'
import { server } from '../test/msw-server'
import { renderApp } from '../test/render-app'

beforeEach(() => {
  resetMockData()
  server.use(...handlers)
})

function signIn(role: string) {
  const user = getDb().users.find((u) => u.role === role && u.active)!
  server.use(http.post('*/api/v1/auth/refresh', () => HttpResponse.json({
    accessToken: tokenFor(user), expiresIn: 900,
    user: { id: user.id, fullName: user.fullName, email: user.email, role: user.role, areaId: user.areaId },
  })))
}

it('ofrece únicamente exportaciones implementadas y espera a que terminen de cargar los datos', async () => {
  signIn('SUPERVISOR')
  let finishLoading!: () => void
  const loading = new Promise<void>((resolve) => { finishLoading = resolve })
  server.use(http.get('*/api/v1/requests', async () => { await loading; return undefined }))
  renderApp('/reportes')
  const buttons = await screen.findAllByRole('button', { name: 'CSV' })
  expect(buttons.every((button) => button.hasAttribute('disabled'))).toBe(true)
  expect(screen.queryByRole('button', { name: 'PDF' })).not.toBeInTheDocument()
  finishLoading()
  await waitFor(() => expect(buttons.every((button) => !button.hasAttribute('disabled'))).toBe(true))
})

it('no permite activar correo inexistente y conserva los demás ajustes', async () => {
  signIn('ADMINISTRADOR')
  renderApp('/admin/configuracion')
  const hours = await screen.findByLabelText('Cierre automático tras resolución (horas)')
  expect(screen.queryByRole('switch', { name: 'Notificaciones por correo' })).not.toBeInTheDocument()
  expect(screen.getByText(/Las notificaciones se envían dentro de la aplicación/)).toBeInTheDocument()
  const user = userEvent.setup()
  await user.clear(hours)
  await user.type(hours, '48')
  await user.click(screen.getByRole('button', { name: 'Guardar cambios' }))
  expect(await screen.findByText('Configuración guardada')).toBeInTheDocument()
  expect(getDb().config).toMatchObject({ autoCloseHours: 48, emailNotifications: false })
})
