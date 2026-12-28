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
    ['Ministry books for every grade (official PDF)', './welcome/grades/'],
  ]
  for (const [name, href] of expected) {
    const link = page.getByRole('link', { name })
    await expect(link).toBeVisible()
    await expect(link).toHaveAttribute('href', href)
  }
})

test('the study-page block sits below the home screen actions', async ({ page }) => {
  await page.goto('/#/')
  const articles = await page.getByRole('link', { name: 'Written explanation for every lesson' }).boundingBox()
  const askTutor = await page.getByRole('link', { name: 'Ask the AI tutor' }).boundingBox()
  expect(articles).not.toBeNull()
  expect(askTutor).not.toBeNull()
  expect(articles!.y).toBeGreaterThan(askTutor!.y)
})
