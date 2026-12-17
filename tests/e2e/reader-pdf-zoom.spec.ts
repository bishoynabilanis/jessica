import { test, expect } from '@playwright/test'

for (const reader of ['kids', 'study'] as const) {
  for (const language of ['ar', 'en'] as const) {
    test(`${reader} reader (${language}) keeps zoom controls and both PDF edges reachable`, async ({ page }, testInfo) => {
      const ar = language === 'ar'
      await page.route('https://abacus.jasoncameron.dev/**', route => route.abort())
      await page.addInitScript(({ language, reader }) => {
        sessionStorage.setItem('jessica-counted-session', '1')
        if (localStorage.getItem('jessica-profile-v1')) return
        localStorage.setItem('jessica-profile-v1', JSON.stringify({
          state: {
            onboarded: true,
            acceptedTerms: 1,
            name: 'Reader test',
            customBooks: [],
            settings: { language, gradeLevel: reader === 'kids' ? 1 : 7, primaryUi: 'auto', sound: false },
          },
          version: 3,
        }))
      }, { language, reader })
      await page.goto('/')
      await page.locator('input[type=file]').setInputFiles('tests/e2e/fixtures/mini-book.pdf')
      await page.getByRole('button', { name: ar ? 'ضيف للمكتبة' : 'Add to library', exact: true }).click()
      await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('jessica-profile-v1') ?? '{}').state?.customBooks?.length)).toBe(1)
      const id = await page.evaluate(() => JSON.parse(localStorage.getItem('jessica-profile-v1') ?? '{}').state.customBooks[0].id as string)
      const path = reader === 'kids' ? '/kids/reader/' : '/reader/'
      // The book is persisted before the router and dashboard are ready. Follow the real link.
      await page.locator(`a[href="#${path}${encodeURIComponent(id)}"]`).first().click()
      await expect(page).toHaveURL(new RegExp(`#${path}`))
      await expect(page.locator('html')).toHaveAttribute('dir', ar ? 'rtl' : 'ltr')
      const canvas = page.locator('.pdf-stage canvas')
      const scroller = page.locator('[data-pdf-page]').locator('..')
      const zoomIn = page.getByRole('button', { name: ar ? 'تكبير' : 'Zoom in', exact: true })
      const zoomOut = page.getByRole('button', { name: ar ? 'تصغير' : 'Zoom out', exact: true })
      const fit = page.getByRole('button', { name: ar ? 'ملاءمة' : 'Fit', exact: true })
      const measure = () => scroller.evaluate(el => ({ pane: el.clientWidth, canvas: el.querySelector('canvas')!.width }))
      const expectZoom = async (zoom: number) => {
        await expect(page.locator('span.w-10').getByText(`${zoom}%`, { exact: true })).toBeVisible()
        await expect(page.locator('.pdf-text-layer')).toContainText('Alef Baa')
        await expect(page.locator('.pdf-text-layer')).not.toHaveClass(/opacity-90/)
      }
      await expectZoom(100)
      const start = await measure()
      await zoomIn.click()
      await expectZoom(115)
      expect((await measure()).pane).toBe(start.pane)
      await zoomIn.click()
      await expectZoom(130)
      const enlarged = await measure()
      expect(enlarged.pane).toBe(start.pane)
      expect(enlarged.canvas / start.canvas).toBeCloseTo(1.3, 1)
      const scroll = () => scroller.evaluate(el => Math.abs(el.scrollLeft))
      const rightOrLeftEdge = (left: boolean) => scroller.evaluate((el, left) => {
        const pane = el.getBoundingClientRect()
        const pdf = el.querySelector('canvas')!.getBoundingClientRect()
        return left ? pdf.left - pane.left : pane.right - pdf.right
      }, left)
      await scroller.hover({ position: { x: 100, y: 120 } })
      await page.mouse.wheel(ar ? -1600 : 1600, 0)
      await expect.poll(scroll).toBeGreaterThan(20)
      await expect.poll(() => rightOrLeftEdge(ar)).toBeGreaterThanOrEqual(-1)
      if (ar && reader === 'kids') await testInfo.attach('zoomed and panned', { body: await page.screenshot({ animations: 'disabled' }), contentType: 'image/png' })
      await page.mouse.wheel(ar ? 1600 : -1600, 0)
      await expect.poll(scroll).toBeLessThanOrEqual(1)
      await expect.poll(() => rightOrLeftEdge(!ar)).toBeGreaterThanOrEqual(-1)
      await zoomOut.press('Enter')
      await expectZoom(115)
      await fit.click()
      await expectZoom(100)
      await expect.poll(measure).toEqual(start)
      await expect(canvas).toBeInViewport()
    })
  }
}
