import { expect, test, type Page } from '@playwright/test'
import { accounts, type Account } from './demoUsers.ts'
import { Api, login as signIn, openTab, uniqueTag } from './support.ts'

async function login(page: Page, account: Account) {
  // Each role starts a fresh browser session; /login redirects an already authenticated user.
  await page.context().clearCookies()
  await signIn(page, account)
}

async function confirmAction(page: Page, title: string, button = title) {
  await page.getByRole('region', { name: 'Detalle' }).getByRole('button', { name: title, exact: true }).click()
  const dialog = page.getByRole('dialog', { name: title, exact: true })
  await dialog.getByRole('button', { name: button, exact: true }).click()
  await expect(dialog).toBeHidden()
}

async function resolve(page: Page, solution: string) {
  await page.getByRole('region', { name: 'Detalle' }).getByRole('button', { name: 'Marcar como resuelta' }).click()
  const dialog = page.getByRole('dialog', { name: 'Marcar como resuelta' })
  await dialog.getByRole('textbox', { name: 'Comentario de solución' }).fill(solution)
  await dialog.getByRole('button', { name: 'Marcar como resuelta' }).click()
  await expect(dialog).toBeHidden()
  await expect(page.getByRole('region', { name: 'Detalle' })).toContainText('Resuelta')
}

// Technical regression for the shared U01–U04 request. Human usability is recorded separately.
test('U01–U04 share one request through rejection, second resolution and rating', async ({ page }, testInfo) => {
  test.setTimeout(120_000) // Complete journey with seven logins and two resolutions, without changing per-action limits.
  const tag = uniqueTag()
  await login(page, accounts.estudiante)
  await page.goto('/solicitudes/nueva')
  await page.getByLabel('Categoría *').selectOption('Electricidad')
  await page.getByRole('radio', { name: /^Media/ }).click()
  await page.getByLabel('Facultad *').selectOption('Facultad de Ingeniería de Sistemas e Informática')
  await page.getByLabel('Pabellón *').selectOption('Pabellón Principal')
  await page.getByLabel('Ambiente *').selectOption('Aula 101')
  await page.getByRole('button', { name: 'Registrar solicitud' }).click()
  await expect(page.getByRole('heading', { name: 'Solicitud registrada' })).toBeHidden()
  await expect(page.getByLabel('Descripción *')).toHaveAttribute('aria-invalid', 'true')
  await page.getByLabel('Descripción *').fill(`El tomacorriente del aula dejó de funcionar desde ayer (${tag}).`)
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64')
  await page.getByLabel(/Arrastra archivos/).setInputFiles({ name: 'incidencia.png', mimeType: 'image/png', buffer: png })
  await page.getByRole('button', { name: 'Registrar solicitud' }).click()
  await expect(page.getByRole('heading', { name: 'Solicitud registrada' })).toBeVisible()
  const code = (await page.getByText(/SOL-\d{4}-\d{6}/).first().textContent())!.trim()
  await testInfo.attach('shared-request', { body: JSON.stringify({ code, tag }), contentType: 'application/json' })
  await page.getByRole('button', { name: 'Ver solicitud' }).click()
  const detail = page.getByRole('region', { name: 'Detalle' })
  await expect(detail).toContainText('Registrada')
  await openTab(page, 'Evidencias')
  await expect(page.getByRole('tabpanel')).toContainText('incidencia.png')
  await page.goto('/solicitudes')
  await page.getByRole('searchbox', { name: 'Buscar' }).fill(tag)
  await expect(page.getByRole('row').filter({ hasText: code })).toHaveCount(1)

  await login(page, accounts.supervisor)
  await page.goto(`/solicitudes/${code}`)
  await confirmAction(page, 'Pasar a evaluación')
  await expect(detail).toContainText('En evaluación')
  await detail.getByRole('button', { name: 'Cambiar prioridad' }).click()
  const priority = page.getByRole('dialog', { name: 'Cambiar prioridad' })
  await priority.getByLabel('Nueva prioridad').selectOption({ label: 'Crítica · 8 h' })
  await expect(priority.getByText(/^Nuevo vencimiento:/)).toBeVisible()
  await priority.getByRole('button', { name: 'Cambiar prioridad' }).click()
  await expect(priority).toBeHidden()
  await detail.getByRole('button', { name: 'Asignar técnico' }).click()
  const assign = page.getByRole('dialog', { name: 'Asignar técnico' })
  await assign.getByLabel('Técnico del área').selectOption({ label: (await assign.getByRole('option', { name: new RegExp(`^${accounts.tecnico.name} ·`) }).textContent())! })
  await assign.getByRole('button', { name: 'Asignar', exact: true }).click()
  await expect(assign).toBeHidden()
  await expect(detail).toContainText('Asignada')
  await expect(detail).toContainText(accounts.tecnico.name)
  await expect(detail).toContainText('Plazo de atención · 8 h')

  await login(page, accounts.tecnico)
  await page.getByRole('searchbox', { name: 'Buscar' }).fill(tag)
  await page.getByRole('row').filter({ hasText: code }).click()
  await openTab(page, 'Comentarios')
  const comment = `Se revisará el circuito del aula. ${tag}`
  await page.getByRole('textbox', { name: 'Escribe un comentario' }).fill(comment)
  await page.getByRole('button', { name: 'Enviar', exact: true }).click()
  await expect(page.getByRole('tabpanel')).toContainText(comment)
  await confirmAction(page, 'Iniciar atención')
  await expect(detail).toContainText('En atención')
  await resolve(page, 'Se reemplazó el tomacorriente averiado.')

  await login(page, accounts.estudiante)
  await page.goto('/notificaciones')
  await expect(page.getByRole('main').getByRole('button').filter({ hasText: code }).filter({ hasText: 'Resuelta' }).first()).toBeVisible()
  await page.goto(`/solicitudes/${code}`)
  await page.getByRole('button', { name: 'Rechazar solución' }).click()
  const reject = page.getByRole('dialog', { name: 'Rechazar solución' })
  const reason = 'El tomacorriente sigue sin dar corriente al conectar el equipo.'
  await reject.getByRole('textbox', { name: 'Motivo' }).fill(reason)
  await reject.getByRole('button', { name: 'Rechazar solución' }).click()
  await expect(reject).toBeHidden()
  await expect(detail).toContainText('En atención')

  await login(page, accounts.tecnico)
  await page.goto(`/solicitudes/${code}`)
  const finalSolution = 'Se reparó el cableado y se comprobó el funcionamiento con carga.'
  await resolve(page, finalSolution)
  await login(page, accounts.estudiante)
  await page.goto(`/solicitudes/${code}`)
  const rating = page.getByRole('region', { name: '¿Quedó resuelto?' })
  await expect(rating).toContainText(finalSolution)
  await rating.getByRole('radio', { name: '4 estrellas' }).click()
  await rating.getByRole('textbox', { name: 'Comentario' }).fill('La segunda atención solucionó el problema.')
  await rating.getByRole('button', { name: 'Confirmar y cerrar' }).click()
  await expect(detail).toContainText('Cerrada')
  await openTab(page, 'Historial')
  await expect(page.getByRole('tabpanel')).toContainText('Resuelta → En atención')
  await expect(page.getByRole('tabpanel')).toContainText(reason)
  await expect(page.getByRole('tabpanel')).toContainText('Resuelta → Cerrada')
  const api = await Api.of(page)
  expect(await api.get(`/requests/${code}`)).toMatchObject({ status: 'CERRADA', rating: { score: 4 } })
})
