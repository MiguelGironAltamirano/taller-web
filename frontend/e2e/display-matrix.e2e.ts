import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'
import { accounts } from './demoUsers.ts'
import { login } from './support.ts'

// Automated checks supplement the separate keyboard, NVDA and visual review.
for (const width of [375, 1440]) {
  for (const dark of [false, true]) {
    for (const [role, account] of Object.entries({ requester: accounts.estudiante, supervisor: accounts.supervisor, technician: accounts.tecnico, administrator: accounts.admin })) {
      test(`${role} at ${width}px in ${dark ? 'dark' : 'light'} mode`, async ({ page }, testInfo) => {
        await page.setViewportSize({ width, height: 900 })
        await page.addInitScript((enabled) => localStorage.setItem('unmsm_dark', enabled ? '1' : '0'), dark)
        await login(page, account)
        await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
        await expect.poll(() => page.locator('html').evaluate((el) => el.classList.contains('dark'))).toBe(dark)
        await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0)
        const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()
        await testInfo.attach('axe', { body: JSON.stringify(results.violations, null, 2), contentType: 'application/json' })
        await testInfo.attach('screen', { body: await page.screenshot({ fullPage: true }), contentType: 'image/png' })
        expect(results.violations).toEqual([])
      })
    }
  }
}
