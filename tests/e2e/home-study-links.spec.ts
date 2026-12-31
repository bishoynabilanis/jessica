import { test, expect } from '@playwright/test'

const profile = {
  state: {
    onboarded: true,
    acceptedTerms: 1,
    name: 'Tester',
    apiKey: 'AIzaFAKE',
    model: 'gemini-1.5-flash',
    xp: 120,
    streak: 3,
    coins: 12,
    settings: {
      language: 'en',
      gradeLevel: 7,
      curriculum: 'egypt',
      schoolType: 'government',
      primaryUi: 'auto',
      aiProvider: 'gemini',
      theme: 'dark',
      voiceLocale: '',
      shareCounts: false,
      shareErrors: false,
    },
    customBooks: [
      {
        id: 'test-book',
        title: 'Test Book',
        subject: 'English',
        grade: 7,
        term: 'Term 1',
        pageCount: 10,
        custom: true,
        units: [],
      },
    ],
  },
  version: 3,
}

test.beforeEach(async ({ context }) => {
  await context.addInitScript((payload) => {
    window.localStorage.setItem('jessica-profile-v1', JSON.stringify(payload))
    window.sessionStorage.setItem('jessica-counted-session', '1')
  }, profile)
})

test('home screen links to the static study pages', async ({ page }) => {
  await page.goto('/#/')

  const articles = page.getByRole('link', { name: 'Written explanation for every lesson' })
  await expect(articles).toBeVisible()
  await expect(articles).toHaveAttribute('href', './articles/')

  const expected: [string, string][] = [
    ['All video lessons, explained', './watch/'],
    ['Grammar explained on video', './watch/grammar/'],
    ['Lessons arranged by grade and term', './learn/'],
    ['Ministry books for every grade (official PDF)', './welcome/grades/'],
  ]
  for (const [name, href] of expected) {
    const link = page.getByRole('link', { name })
    await expect(link).toBeVisible()
    await expect(link).toHaveAttribute('href', href)
  }
})

// The card is translated through tr(), which falls back to the raw English key
// when a dictionary has no entry, so an English-only run cannot see a row that
// was added to some dictionaries and not the Arabic one (that is how the /learn/
// row shipped in English on an Arabic profile). This run reads the same link in
// Arabic.
test('the study-page block reads in Arabic for an Arabic profile', async ({ page }) => {
  await page.addInitScript(() => {
    const raw = window.localStorage.getItem('jessica-profile-v1')
    if (!raw) return
    const saved = JSON.parse(raw)
    saved.state.settings.language = 'ar'
    window.localStorage.setItem('jessica-profile-v1', JSON.stringify(saved))
  })
  await page.goto('/#/')

  const learn = page.getByRole('link', { name: 'الشروحات مرتبة بالصف والترم' })
  await expect(learn).toBeVisible()
  await expect(learn).toHaveAttribute('href', './learn/')

  // A row that fell back to English would still be in the DOM; assert the raw
  // key is not what a reader sees.
  await expect(page.getByRole('link', { name: 'Lessons arranged by grade and term' })).toHaveCount(0)
})

test('the study-page block sits below the home screen actions', async ({ page }) => {
  await page.goto('/#/')
  const articles = page.getByRole('link', { name: 'Written explanation for every lesson' })
  const askTutor = page.getByRole('link', { name: 'Ask the AI tutor' })
  await expect(articles).toBeVisible()
  await expect(askTutor).toBeVisible()
  // The blocks above these links can still settle after first paint (web font,
  // late layout), which moved the measurement by ~100px in CI on 2026-12-31 and
  // failed a page that was in fact in the right order. Measure the document
  // position once it stops moving instead of trusting the first bounding box.
  await page.evaluate(() => document.fonts.ready)
  const settledTop = async (locator: typeof articles) => {
    let last = await locator.evaluate((el) => el.getBoundingClientRect().top + window.scrollY)
    for (let i = 0; i < 20; i += 1) {
      await page.waitForTimeout(100)
      const next = await locator.evaluate((el) => el.getBoundingClientRect().top + window.scrollY)
      if (Math.abs(next - last) < 0.5) return next
      last = next
    }
    return last
  }
  const articlesTop = await settledTop(articles)
  const askTutorTop = await settledTop(askTutor)
  expect(articlesTop).toBeGreaterThan(askTutorTop)
})
