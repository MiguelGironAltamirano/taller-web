import { expect, test } from '@playwright/test'
import { accounts } from './demoUsers.ts'
import { Api, createRequest, login, uniqueTag } from './support.ts'

test('the command palette searches the real API without preloading every request', async ({ page, request }) => {
  const tag = uniqueTag()
  const requester = await Api.as(request, accounts.estudiante.email)
  const code = await createRequest(requester, { description: `Revisar el enchufe de la sala de estudio (${tag}).` })
  const queries: URLSearchParams[] = []
  page.on('request', (request) => {
    const url = new URL(request.url())
    if (url.pathname === '/api/v1/requests') queries.push(url.searchParams)
  })

  await login(page, accounts.admin)
  await page.goto('/admin/usuarios')
  await expect(page.getByRole('button', { name: 'Nuevo usuario' })).toBeVisible()
  expect(queries).toHaveLength(0)
  await page.keyboard.press('Control+k')
  const palette = page.getByRole('dialog', { name: 'Paleta de comandos' })
  await palette.getByRole('combobox', { name: 'Buscar' }).fill(tag)
  await palette.getByRole('option', { name: new RegExp(code) }).click()
  await expect(page.getByRole('heading', { name: code, level: 1 })).toBeVisible()
  expect(queries.some((q) => q.get('q') === tag && q.get('size') === '5')).toBe(true)
  expect(queries.every((q) => q.get('size') !== '500')).toBe(true)
})
