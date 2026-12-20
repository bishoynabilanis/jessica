import { test, expect } from '@playwright/test'

// A profile saved by an older release (version 3) must survive the crash-report
// migration: every field the person already had stays, only shareErrors is
// forced off, and the profile is written back as version 4.
//
// The fixture is synthetic. The key below is a placeholder, never a real one.
const V3_PROFILE = {
  state: {
    onboarded: true,
    acceptedTerms: 1,
    name: 'Synthetic Learner',
    apiKey: 'test-key-not-real',
    aiKeys: { gemini: 'test-key-not-real' },
    customBooks: [
      { id: 'b1', title: 'Science', subject: 'Science', grade: 9, term: 'Term 1', pageCount: 40, custom: true, units: [] },
      { id: 'b2', title: 'Maths', subject: 'Maths', grade: 8, term: 'Term 2', pageCount: 60, custom: true, units: [] },
    ],
    completedTopics: ['t1'],
    skillStats: { fractions: { correct: 3, total: 4 } },
    mistakes: [],
    dailyLog: {},
    settings: {
      language: 'ar',
      gradeLevel: 9,
      curriculum: 'egypt',
      schoolType: 'government',
      primaryUi: 'auto',
      aiProvider: 'openai',
      aiBaseUrl: 'https://example.invalid/v1',
      theme: 'dark',
      keyOptional: false,
      quickStart: false,
      sound: true,
      aiMode: 'cloud',
      shareCounts: false,
      shareErrors: true,
    },
  },
  version: 3,
}

test('a version 3 profile keeps its fields and becomes version 4 with sharing off', async ({ page }) => {
  await page.addInitScript((profile) => {
    localStorage.setItem('jessica-profile-v1', JSON.stringify(profile))
    localStorage.setItem('jessica-disclaimer-v1', '1')
  }, V3_PROFILE)
  await page.goto('/')
  await page.waitForTimeout(800)

  const stored = await page.evaluate(() => {
    const raw = localStorage.getItem('jessica-profile-v1')
    return raw ? JSON.parse(raw) : null
  })
  expect(stored, 'the profile must still be in storage').not.toBeNull()
  expect(stored.version).toBe(4)

  const s = stored.state
  // Crash reporting is off, whatever the old profile said.
  expect(s.settings.shareErrors).toBe(false)
  // Everything else the person had is untouched.
  expect(s.name).toBe('Synthetic Learner')
  expect(s.apiKey).toBe('test-key-not-real')
  expect(s.aiKeys).toEqual({ gemini: 'test-key-not-real' })
  expect(s.customBooks.map((b: { id: string }) => b.id)).toEqual(['b1', 'b2'])
  expect(s.customBooks[0].title).toBe('Science')
  expect(s.settings.aiProvider).toBe('openai')
  expect(s.settings.aiBaseUrl).toBe('https://example.invalid/v1')
  expect(s.settings.shareCounts).toBe(false)
  expect(s.settings.language).toBe('ar')
  expect(s.completedTopics).toEqual(['t1'])
})
