import { createHash } from 'node:crypto'
import { test, expect } from '@playwright/test'

test('PDF glyph placement does not depend on the canvas reading direction', async ({ browser, baseURL }, testInfo) => {
  test.setTimeout(60_000)
  const canvasHashes = []
  for (const direction of ['ltr', 'rtl'] as const) {
    const context = await browser.newContext({ baseURL, viewport: { width: 1280, height: 900 }, serviceWorkers: 'block' })
    try {
      await context.route('https://abacus.jasoncameron.dev/**', route => route.abort())
      await context.addInitScript((dir) => {
        sessionStorage.setItem('jessica-counted-session', '1')
        document.addEventListener('DOMContentLoaded', () => {
          // Keep the app and layout the same. Change only the canvas's inherited direction.
          const style = document.createElement('style')
          style.textContent = `.pdf-stage { direction: ${dir}; }`
          document.head.append(style)
        })
      }, direction)
      const page = await context.newPage()
      await page.goto('/')
      await page.getByRole('button', { name: 'العربية', exact: true }).click()
      await page.getByRole('textbox').fill('Reader test')
      await page.getByRole('checkbox').check()
      await page.getByRole('button', { name: 'ابدأ', exact: true }).click()
      await page.locator('input[type=file]').setInputFiles('tests/e2e/fixtures/mini-book.pdf')
      await page.getByRole('button', { name: 'ضيف للمكتبة', exact: true }).click()
      await page.getByRole('link').filter({ hasText: /mini.book/i }).first().click()
      const stage = page.locator('.pdf-stage')
      await expect(stage.locator('.pdf-text-layer')).toContainText('Alef Baa')
      await expect(page.getByText('100%', { exact: true })).toBeVisible()
      const canvas = stage.locator('canvas')
      await expect(canvas).toHaveCSS('direction', direction)
      const pixels = await canvas.evaluate((el: HTMLCanvasElement) => {
        const ink = el.getContext('2d')?.getImageData(0, 0, el.width, Math.min(el.height, 140)).data
        return ink?.some((value, index) => index % 4 === 0 && value < 128) ? el.toDataURL().split(',')[1] : null
      })
      expect(pixels, 'the PDF page must paint visible ink').not.toBeNull()
      const png = Buffer.from(pixels!, 'base64')
      await testInfo.attach(`reader-${direction}`, { body: png, contentType: 'image/png' })
      canvasHashes.push(createHash('sha256').update(png).digest('hex'))
    } finally {
      await context.close()
    }
  }
  expect(canvasHashes[1]).toBe(canvasHashes[0])
})
