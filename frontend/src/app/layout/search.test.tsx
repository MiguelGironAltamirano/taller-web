import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { beforeEach, expect, it } from 'vitest'
import { codeOf, getDb } from '../../mocks/db'
import { handlers, resetMockData } from '../../mocks/handlers'
import { tokenFor } from '../../mocks/http'
import { server } from '../../test/msw-server'
import { renderApp } from '../../test/render-app'

beforeEach(() => { resetMockData(); server.use(...handlers) })

it('busca solicitudes en el servidor sin precargar toda la colección desde cualquier pantalla', async () => {
  const admin = getDb().users.find((u) => u.role === 'ADMINISTRADOR')!
  const calls: URLSearchParams[] = []
  server.use(
    http.post('*/api/v1/auth/refresh', () => HttpResponse.json({
      accessToken: tokenFor(admin), expiresIn: 900,
      user: { id: admin.id, fullName: admin.fullName, email: admin.email, role: admin.role, areaId: admin.areaId },
    })),
    http.get('*/api/v1/requests', ({ request }) => { calls.push(new URL(request.url).searchParams); return undefined }),
  )
  renderApp('/admin/usuarios')
  await screen.findByRole('button', { name: 'Nuevo usuario' })
  expect(calls).toHaveLength(0)

  const user = userEvent.setup()
  await user.keyboard('{Control>}k{/Control}')
  const palette = await screen.findByRole('dialog', { name: 'Paleta de comandos' })
  const code = codeOf(getDb().requests[0])
  await user.type(within(palette).getByRole('combobox', { name: 'Buscar' }), code)
  await within(palette).findByRole('option', { name: new RegExp(code) })
  expect(calls.some((p) => p.get('q') === code && p.get('size') === '5')).toBe(true)
  expect(calls.every((p) => p.get('size') !== '500')).toBe(true)
})
