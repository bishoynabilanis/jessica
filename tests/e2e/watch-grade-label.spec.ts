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
