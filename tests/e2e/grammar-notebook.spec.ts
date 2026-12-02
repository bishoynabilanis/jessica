import { test, expect } from '@playwright/test'

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    if (window.localStorage.getItem('jessica-profile-v1')) return
    const book = { id: 'k1', title: 'English 1', subject: 'English', grade: 1, term: 'Term 1', pageCount: 60, custom: true, units: [] }
    window.localStorage.setItem(
      'jessica-profile-v1',
      JSON.stringify({
        state: {
          onboarded: true,
          acceptedTerms: 1,
          name: 'Maria',
          apiKey: '',
          model: 'gemini-1.5-flash',
          xp: 10,
          streak: 1,
          coins: 0,
          customBooks: [book],
          completedTopics: [],
          skillStats: {},
          mistakes: [],
          dailyLog: {},
          settings: { language: 'en', gradeLevel: 1, curriculum: 'egypt', schoolType: 'government', primaryUi: 'auto', aiProvider: 'gemini', theme: 'dark', keyOptional: true, quickStart: false },
        },
        version: 3,
      }),
    )
    window.localStorage.setItem('jessica-disclaimer-v1', '1')
  })
})

test('a Primary 1 child opens the grammar notebook, sees the lessons and can open a video and page', async ({ page }) => {
  await page.goto('/#/kids/library')
  await page.getByTestId('grammar-entry').click()
  await expect(page.getByRole('heading', { name: 'Grammar notebook' })).toBeVisible()
  await expect(page.locator('[data-testid^="grammar-p1-t1-"]')).toHaveCount(12)
  await expect(page.locator('[data-testid^="grammar-p2-t1-"]')).toHaveCount(12)
  await expect(page.locator('[data-testid^="grammar-p3-t1-"]')).toHaveCount(29)
  await expect(page.locator('[data-testid^="grammar-pr1-t1-"]')).toHaveCount(24)
  await expect(page.locator('[data-testid^="grammar-pr2-t1-"]')).toHaveCount(36)

  const reviewLabel = page.getByTestId('grammar-pr2-t1-r1-l1')
  await expect(reviewLabel).toContainText('Review 1')
  await expect(reviewLabel).not.toContainText('Unit')
  await expect(page.getByTestId('grammar-pr2-t1-r2-l2')).toContainText('Review 2')
  await expect(page.getByTestId('grammar-pr2-t1-u6-l6')).toContainText('Unit 6')

  await page.getByTestId('grammar-p1-t1-u1-l1').getByRole('button').click()
  const video = page.getByTestId('grammar-p1-t1-u1-l1').locator('video')
  await expect(video).toBeVisible()
  const src = (await video.getAttribute('src')) || ''
  const pdf = page.getByTestId('grammar-p1-t1-u1-l1').getByRole('link', { name: /Notebook page/ })
  const href = (await pdf.getAttribute('href')) || ''
  const base = 'http://127.0.0.1:4174/'
  expect((await page.request.get(new URL(src, base).toString())).status()).toBe(200)
  const pdfRes = await page.request.get(new URL(href, base).toString())
  expect(pdfRes.status()).toBe(200)
  expect((await pdfRes.body()).subarray(0, 4).toString()).toBe('%PDF')
})
