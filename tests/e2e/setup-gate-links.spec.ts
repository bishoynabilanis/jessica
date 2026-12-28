import { test, expect } from '@playwright/test'

const profile = {
  state: {
    onboarded: true,
    acceptedTerms: 1,
    name: 'Tester',
    apiKey: 'AIzaFAKE',
    model: 'gemini-1.5-flash',
    xp: 0,
    streak: 0,
    coins: 0,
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
    customBooks: [],
  },
  version: 3,
}

test.beforeEach(async ({ context }) => {
  await context.addInitScript((payload) => {
    window.localStorage.setItem('jessica-profile-v1', JSON.stringify(payload))
    window.sessionStorage.setItem('jessica-counted-session', '1')
  }, profile)
})

test('the setup gate links to the free study pages', async ({ page }) => {
  await page.goto('/#/')
  await expect(page.getByText('Add a book and the app opens')).toBeVisible()

  const expected: [string, string][] = [
    ['Written explanation for every lesson', './articles/'],
    ['All video lessons, explained', './watch/'],
    ['Ministry books for every grade (official PDF)', './welcome/grades/'],
  ]
  for (const [name, href] of expected) {
    const link = page.getByRole('link', { name })
    await expect(link).toBeVisible()
    await expect(link).toHaveAttribute('href', href)
  }
})

test('the gate still blocks the app until a book is added', async ({ page }) => {
  await page.goto('/#/')
  await expect(page.getByText('Add a book and the app opens')).toBeVisible()
  await expect(page.getByRole('link', { name: 'Ask the AI tutor' })).toHaveCount(0)
})
