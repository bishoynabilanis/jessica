import { expect, test } from '@playwright/test'
import { existsSync, readdirSync, readFileSync } from 'node:fs'

const entries = JSON.parse(readFileSync('public/articles/search-index.json', 'utf8')) as
  { slug: string; title: string; grade: number; unit: number | null; kind?: string }[]
// The four term-review pages are in the index too (idea 260), and they are not
// lesson articles: no unit, and the hub links them rather than a grade folder.
const lessons = entries.filter((entry) => entry.kind !== 'review')
const reviews = entries.filter((entry) => entry.kind === 'review')

test('generated search index includes every published lesson once', () => {
  const published = readdirSync('public/articles', { withFileTypes: true })
    .filter((dir) => dir.isDirectory() && /^(p1|p4|p5|pr1|pr2|p2|p3)-/.test(dir.name)).map((dir) => dir.name).sort()
  expect(lessons.map(({ slug }) => slug).sort()).toEqual(published)
  for (const { slug, title, grade, unit } of lessons) {
    expect(title.trim()).not.toBe('')
    expect(grade).toBe(slug.startsWith('p1-') ? 1 : slug.startsWith('p4-') ? 4 : slug.startsWith('p5-') ? 5 : slug.startsWith('pr1-') ? 7 : slug.startsWith('pr2-') ? 8 : slug.startsWith('p2-') ? 8 : 9)
    expect(Number.isInteger(unit) && Number(unit) > 0).toBe(true)
  }
})

test('the index carries the term-review pages the hub links', () => {
  const hub = readFileSync('public/articles/index.html', 'utf8')
  const linked = [...new Set([...hub.matchAll(/href="(review-t1-[a-z0-9-]+)\//g)].map((m) => m[1]))]
  expect(linked.length).toBe(4)
  expect(reviews.map(({ slug }) => slug).sort()).toEqual([...linked].sort())
  for (const { slug, title, grade, unit } of reviews) {
    expect(title.trim()).not.toBe('')
    expect(grade).toBeGreaterThan(0)
    expect(unit).toBeNull()
    expect(slug.startsWith('review-t1-')).toBe(true)
  }
})

test('article search matches Arabic and English without sending query text', async ({ page }) => {
  const requests: string[] = []
  page.on('request', (request) => requests.push(request.url()))
  await page.goto('./articles/')
  const search = page.getByRole('searchbox', { name: /Search articles/ })
  const results = page.locator('#article-search-results')
  await expect(search).toBeEnabled()
  await search.fill('gReEtInGs')
  await expect(results.getByRole('link', { name: /Greetings/ })).toHaveAttribute('href', /\/articles\/p1-t1-u1-l1\/$/)
  await search.fill('التَّحِيَّة وَالتَّعَارُف')
  await expect(results.getByRole('link', { name: /التحية والتعارف/ })).toBeVisible()
  await search.fill('Prep 3 Mirror Moment')
  await expect(results.getByRole('link')).toHaveCount(1)
  await expect(results.getByRole('link')).toHaveAttribute('href', /\/articles\/p3-t1-u1-l3\/$/)
  await search.fill('Primary 1 unit ١')
  await expect(results.getByRole('link')).toHaveCount(2)
  await search.fill('privacy-sentinel-84z')
  await expect(page.getByRole('status')).toContainText('No matching articles')
  await expect(page.getByRole('link', { name: 'دروس تالتة إعدادي' })).toBeVisible()
  await search.fill('')
  await expect(results).toBeHidden()
  expect(new URL(page.url()).search).toBe('')
  // The analytics loader is the only off-origin request this page may make.
  const analytics = (url: string) => /(^|\.)google-analytics\.com$/.test(new URL(url).hostname) || new URL(url).hostname === 'www.googletagmanager.com'
  expect(requests.every((url) => new URL(url).origin === new URL(page.url()).origin || analytics(url))).toBe(true)
  expect(requests.some((url) => url.includes('privacy-sentinel-84z'))).toBe(false)
})

test('first standalone article visit supports offline reload and search', async ({ page, context }) => {
  await page.goto('./articles/')
  const search = page.getByRole('searchbox', { name: /Search articles/ })
  await expect(search).toBeEnabled()
  await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller), undefined, { timeout: 20000 })
  await context.setOffline(true)
  await page.reload()
  await expect(search).toBeEnabled()
  await search.fill('Greetings')
  await expect(page.locator('#article-search-results').getByRole('link', { name: /Greetings/ })).toBeVisible()
})

test('missing index leaves grade navigation usable', async ({ page, context }) => {
  await context.route('**/articles/search-index.json', (route) => route.fulfill({ status: 503, body: 'Unavailable' }))
  await page.goto('./articles/')
  await expect(page.getByRole('status')).toContainText('Search is unavailable')
  await expect(page.getByRole('searchbox')).toBeDisabled()
  await expect(page.getByRole('link', { name: 'دروس تالتة إعدادي' })).toHaveAttribute('href', 'grade-9/')
})

test('article navigation never replaces the app shell cache', async ({ page, context }) => {
  // Locally the root is the static server listing; in production it is the app.
  // Either way, visiting a grade hub must not overwrite what offline root serves.
  await page.goto('./articles/')
  await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller), undefined, { timeout: 20000 })
  await page.goto('./')
  const rootTitle = await page.title()
  await page.goto('./articles/')
  await page.getByRole('link', { name: 'دروس الصف الأول الابتدائي' }).click()
  await expect(page).toHaveURL(/\/articles\/primary-1\/$/)
  await expect(page.getByRole('heading', { level: 1 })).toContainText('الصف الأول الابتدائي')
  const shellBodies = await page.evaluate(async () => {
    const bodies: string[] = []
    for (const key of await caches.keys()) {
      const cache = await caches.open(key)
      const hit = await cache.match(new URL('index.html', (await navigator.serviceWorker.ready).scope).href)
      if (hit) bodies.push(await hit.text())
    }
    return bodies
  })
  expect(shellBodies.length).toBeGreaterThan(0)
  expect(shellBodies.every((body) => !body.includes('شرح إنجليزي الصف الأول'))).toBe(true)
  await context.setOffline(true)
  await page.goto('./')
  // The shell's static head survives whether or not the app boots offline;
  // hub HTML cached under the shell key would render the hub's own title.
  await expect(page).toHaveTitle(rootTitle)
  await expect(page.locator('body')).not.toContainText('شرح إنجليزي الصف الأول')
})

// The «أحدث المقالات» block is ordered by the lesson video's publish date, so a
// grade whose lessons went up weeks ago never reached the hub however new its
// writing was: Grade 4 shipped five articles and the hub had no link to any of
// them. The hub now carries one row per grade, and this pins that.
test('the articles hub links the newest article of every grade', () => {
  const GRADES: Record<string, number> = {
    'رابعة ابتدائي': 4, 'خامسة ابتدائي': 5, 'أولى إعدادي': 7, 'تانية إعدادي': 8, 'تالتة إعدادي': 9,
  }
  // The block prints each article's datePublished and picks on that same date, so this
  // reads the pages too. Picking on dateModified instead once chose a different lesson
  // than the row showed (a grade-9 row dated 7 December under rows dated 19 December).
  const published = new Map<string, string>()
  for (const entry of readdirSync('public/articles', { withFileTypes: true })) {
    if (!entry.isDirectory()) continue
    const file = `public/articles/${entry.name}/index.html`
    if (!existsSync(file)) continue
    const date = (readFileSync(file, 'utf8').match(/"datePublished"\s*:\s*"([^"]+)"/) || [])[1]
    if (date) published.set(entry.name, date.slice(0, 10))
  }
  const newest = new Map<number, { slug: string; date: string }>()
  for (const file of readdirSync('scripts/articles/data').filter((name) => name.endsWith('.json'))) {
    const lesson = JSON.parse(readFileSync(`scripts/articles/data/${file}`, 'utf8')) as
      { slug: string; grade: string }
    const grade = GRADES[lesson.grade]
    if (!grade) continue
    const date = published.get(lesson.slug)
    if (!date) continue
    const current = newest.get(grade)
    if (!current || `${date}:${lesson.slug}` > `${current.date}:${current.slug}`) {
      newest.set(grade, { slug: lesson.slug, date })
    }
  }
  expect(newest.size).toBeGreaterThan(0)
  const hub = readFileSync('public/articles/index.html', 'utf8')
  for (const [grade, lesson] of newest) {
    expect(hub, `grade ${grade}`).toContain(`<a href="${lesson.slug}/">`)
    expect(hub, `grade ${grade} hub link`).toContain(`href="grade-${grade}/"`)
  }
})
