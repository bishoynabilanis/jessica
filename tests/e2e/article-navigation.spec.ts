import { expect, test } from '@playwright/test'
import { existsSync, readdirSync, readFileSync } from 'node:fs'

const grades = [
  ['primary-1', 'الصف الأول الابتدائي', 'p1-'],
  ['grade-5', 'خامسة ابتدائي', 'p5-'],
  ['grade-7', 'أولى إعدادي', 'pr1-'],
  ['grade-8', 'تانية إعدادي', 'p2-'],
  ['grade-9', 'تالتة إعدادي', 'p3-'],
] as const
const items = readdirSync('public/articles', { withFileTypes: true })
  .filter((entry) => entry.isDirectory()).map((entry) => entry.name)
const canonicalBase = 'https://bishoynabilanis.github.io/jessica/articles/'

test('article index and grade hubs reach every lesson in the correct grade', async ({ page }) => {
  for (const [hub, grade, prefix] of grades) {
    expect((await page.goto('./articles/'))?.status()).toBe(200)
    const gradeLinks = page.locator('main ul li a')
    await expect(gradeLinks).toHaveCount(grades.length)
    await gradeLinks.getByText(`دروس ${grade}`, { exact: true }).click()
    await expect(page).toHaveURL(new RegExp(`/articles/${hub}/$`))
    await expect(page.getByRole('heading', { level: 1 })).toContainText(grade)
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', `${canonicalBase}${hub}/`)
    const expected = items.filter((slug) => slug.startsWith(prefix)).sort()
    expect(expected.length).toBeGreaterThan(0)
    const found = await page.locator('main ul li a:not(.vid)').evaluateAll((links) =>
      links.map((link) => link.getAttribute('href')).sort(),
    )
    expect(found).toEqual(expected.map((slug) => `../${slug}/`))
    // A row may also carry a video shortcut. It must point at that lesson's own
    // video page, never at another lesson and never at a page that does not exist.
    const shortcuts = await page.locator('main ul li a.vid').evaluateAll((links) =>
      links.map((link) => link.getAttribute('href') ?? ''),
    )
    for (const href of shortcuts) {
      expect(href).toMatch(/^\.\.\/\.\.\/watch\/[a-z0-9-]+\/$/)
      const slug = href.replace(/^\.\.\/\.\.\/watch\//, '').replace(/\/$/, '')
      expect(expected).toContain(slug)
      expect(existsSync(`public/watch/${slug}/index.html`)).toBe(true)
    }
    await page.getByRole('link', { name: 'رجوع', exact: true }).click()
    await expect(page).toHaveURL(/\/articles\/$/)
  }
  expect(readFileSync('public/sitemap.xml', 'utf8')).toContain(`<loc>${canonicalBase}primary-1/</loc>`)
})

test('first-primary lessons return to primary, and first-prep stays in prep', async ({ page }) => {
  // Test navigation only; avoid loading video embeds or reaching the live site.
  await page.route((url) => !['127.0.0.1', 'localhost'].includes(url.hostname), (route) => route.abort())
  for (const slug of items.filter((slug) => slug.startsWith('p1-')).sort()) {
    expect((await page.goto(`./articles/${slug}/`))?.status()).toBe(200)
    const grade = page.getByRole('link', { name: 'الصف الأول الابتدائي', exact: true })
    await expect(grade).toHaveAttribute('href', '../primary-1/')
    const all = page.getByRole('link', { name: /^(المقالات|كل المقالات)$/ }).first()
    await expect(all).toHaveAttribute('href', /^(\.\.\/|https:\/\/bishoynabilanis\.github\.io\/jessica\/articles\/)$/)
    if (['p1-t1-u1-l1', 'p1-t1-u1-l3', 'p1-t1-u2-l1'].includes(slug)) {
      const scripts = await page.locator('script[type="application/ld+json"]').allTextContents()
      const breadcrumb = scripts.map((text) => JSON.parse(text)).find((item) => item['@type'] === 'BreadcrumbList')
      expect(breadcrumb?.itemListElement[2]).toMatchObject({ name: 'الصف الأول الابتدائي', item: `${canonicalBase}primary-1/` })
      await expect(page.getByRole('link', { name: 'مركز الصف الأول الابتدائي' })).toHaveAttribute('href', '../primary-1/')
    }
    await grade.click()
    await expect(page).toHaveURL(/\/articles\/primary-1\/$/)
  }

  await page.goto('./articles/pr1-t1-u1-l1/')
  await expect(page.getByRole('link', { name: 'أولى إعدادي', exact: true })).toHaveAttribute('href', '../grade-7/')
})
