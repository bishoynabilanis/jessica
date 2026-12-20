import { test, expect } from '@playwright/test'

// Crash reports must never leave the device in this build.
//
// Two things are covered here: a fresh profile (no saved settings) sends
// nothing, and a profile saved by an older release — where shareErrors was on
// by default — is migrated to false instead of keeping the old value.
async function boot(page: import('@playwright/test').Page, shareErrors: boolean | null) {
  await page.addInitScript((share) => {
    const settings = {
      language: 'en',
      gradeLevel: 9,
      curriculum: 'egypt',
      schoolType: 'government',
      primaryUi: 'auto',
      aiProvider: 'gemini',
      theme: 'dark',
      keyOptional: true,
      quickStart: false,
      sound: false,
      aiMode: 'cloud',
      shareCounts: false,
    }
    if (share !== null) Object.assign(settings, { shareErrors: share })
    localStorage.setItem(
      'jessica-profile-v1',
      JSON.stringify({
        state: {
          onboarded: true,
          acceptedTerms: 1,
          name: 'T',
          apiKey: '',
          aiKeys: {},
          customBooks: [{ id: 'b1', title: 'Science', subject: 'Science', grade: 9, term: 'Term 1', pageCount: 40, custom: true, units: [] }],
          completedTopics: [],
          skillStats: {},
          mistakes: [],
          dailyLog: {},
          settings,
        },
        version: 3,
      }),
    )
    localStorage.setItem('jessica-disclaimer-v1', '1')
  }, shareErrors)
}

for (const shareErrors of [null, true, false] as const) {
  const label = shareErrors === null ? 'no saved crash setting' : `a saved setting of ${shareErrors}`
  test(`no crash report is sent with ${label}`, async ({ page }) => {
    let sent = 0
    await page.route('https://ntfy.sh/**', (route) => {
      sent += 1
      return route.fulfill({ status: 200, body: '{}' })
    })
    await boot(page, shareErrors)
    await page.goto('/')
    await page.waitForTimeout(500)
    await page.evaluate(() => {
      setTimeout(() => {
        throw new Error('test crash ' + Math.random())
      }, 0)
    })
    await page.waitForTimeout(1200)
    expect(sent).toBe(0)

    // The profile itself must read false after load, so the settings screen and
    // any later release agree that nothing is being shared.
    const stored = await page.evaluate(() => {
      const raw = localStorage.getItem('jessica-profile-v1')
      return raw ? (JSON.parse(raw).state?.settings?.shareErrors ?? null) : null
    })
    expect(stored === null || stored === false).toBe(true)
  })
}
