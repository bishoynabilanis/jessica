import { test, expect } from '@playwright/test'

// Prep-3 watch pages must display the preparatory-stage label (الثالث الإعدادي),
// and genuine primary watch pages must keep their primary label.
test('prep-3 watch page shows the preparatory grade label', async ({ page }) => {
  await page.goto('/watch/p3-t1-u4-l1/')
  await expect(page.locator('body')).toContainText('الثالث الإعدادي')
  await expect(page.locator('body')).not.toContainText('الثالث الابتدائي')
})

test('another prep-3 watch page shows the preparatory grade label', async ({ page }) => {
  await page.goto('/watch/p3-t1-u1-l1/')
  await expect(page.locator('body')).toContainText('الثالث الإعدادي')
})

test('primary-1 watch page keeps the primary grade label', async ({ page }) => {
  await page.goto('/watch/p1-t1-u1-l1/')
  await expect(page.locator('body')).toContainText('الأول الابتدائي')
  await expect(page.locator('body')).not.toContainText('الأول الإعدادي')
})

test('primary-5 watch page keeps the primary grade label', async ({ page }) => {
  await page.goto('/watch/p5-t1-u5-l6/')
  await expect(page.locator('body')).toContainText('الخامس الابتدائي')
})

// Collision guard: a YouTube-backed prep-3 watch entry must show its declared
// duration, never the duration of the grammar notebook's same-id Primary-3 mp4
// (p3-t1-* means Primary 3 in the notebook namespace). The notebook mp4 for
// p3-t1-u1-l1 is ~2m15s; the canonical YouTube video (re-recorded 2026-12-18) is 564s.
test('prep-3 watch page uses declared YouTube duration, not the notebook mp4', async ({ page }) => {
  await page.goto('/watch/p3-t1-u1-l1/')
  await expect(page.locator('body')).toContainText('أبعد من المظهر')
  const html = await page.content()
  expect(html).toContain('PT9M24S')
  expect(html).not.toContain('PT2M15S')
})

// An unavailable watch page must never embed a video or claim metadata. The
// index marks them with "(الفيديو غير متاح)"; there may be none at any given
// time, so the check runs over whatever the index currently marks.
test('unavailable watch pages have no iframe and no VideoObject', async ({ page, request }) => {
  const index = await (await request.get('/watch/')).text()
  const marked = [...index.matchAll(/href="\.\/([^"/]+)\/(?:\/)?">[^<]*<\/a> \(الفيديو غير متاح\)/g)].map((m) => m[1])
  test.skip(marked.length === 0, 'no unavailable watch page is published right now')
  for (const id of marked) {
    await page.goto(`/watch/${id}/`)
    await expect(page.locator('iframe')).toHaveCount(0)
    const html = await page.content()
    expect(html).not.toContain('VideoObject')
    await expect(page.locator('body')).toContainText('مش متاح للمشاهدة هنا حاليًا')
  }
})

// Sitemap coverage: the video sitemap must carry the declared YouTube duration
// for the corrected entry (564s, not the notebook mp4's 135s) and must list the
// prep-3 Unit 3 Lesson 1 video with its own declared duration.
test('video sitemap carries declared durations', async ({ request }) => {
  // The video entries live in the watch child sitemap now.
  const res = await request.get('/sitemap-watch.xml')
  const xml = await res.text()
  const u1l1 = xml.match(/<loc>[^<]*watch\/p3-t1-u1-l1\/<\/loc>[\s\S]*?<\/url>/)
  expect(u1l1).toBeTruthy()
  expect(u1l1[0]).toContain('<video:duration>564</video:duration>')
  expect(u1l1[0]).not.toContain('<video:duration>135</video:duration>')
  const u3l1 = xml.match(/<loc>[^<]*watch\/p3-t1-u3-l1\/<\/loc>[\s\S]*?<\/url>/)
  expect(u3l1).toBeTruthy()
  expect(u3l1[0]).toContain('<video:duration>360</video:duration>')
})

// Declared durations only: every YouTube-backed entry now declares its own
// durationSec, and no entry may fall back to a same-id notebook mp4. p1-t1-u2-l3
// declares 137 s (PT2M17S), which is what the page must show.
test('a lesson page shows its declared duration', async ({ page }) => {
  await page.goto('/watch/p1-t1-u2-l3/')
  const html = await page.content()
  expect(html).toContain('PT2M17S')
})
