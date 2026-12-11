import { test, expect, type Page } from '@playwright/test'
import fs from 'node:fs'
import { officialBooks, officialFor } from '../../src/data/officialBooks'
import { ministryEntryFor } from '../../src/lib/bookCheck'
import { detectFromFilename, matchCatalog, matchOfficialFilename } from '../../src/lib/importBook'

const core = 'off-g2-english-t1'
const second = 'off-g2-english-second-lang-t1'
const ict = 'off-g2-ict-en-t1'
const entry = (id: string) => officialBooks.find((book) => book.id === id)!
const mini = fs.readFileSync('tests/e2e/fixtures/mini-book.pdf')
const fixture = (name: string) => ({ name, mimeType: 'application/pdf', buffer: mini })
const saved = { ...entry(core), title: entry(core).title, catalogId: core, file: `local:${core}`, custom: true, pageCount: 1, units: [] }

async function setup(page: Page, grade: number, books = [saved]) {
  await page.addInitScript(({ grade, books }) => {
    if (!localStorage.getItem('jessica-profile-v1')) {
      localStorage.setItem('jessica-profile-v1', JSON.stringify({ version: 3, state: {
        onboarded: true, acceptedTerms: 1, name: 'Tester', customBooks: books,
        settings: { language: 'en', gradeLevel: grade, curriculum: 'egypt', schoolType: 'languages', primaryUi: 'study', keyOptional: true, quickStart: false },
      } }))
    }
    localStorage.setItem('jessica-disclaimer-v1', '1')
    sessionStorage.setItem('jessica-counted-session', '1')
  }, { grade, books })
  await page.route((url) => url.hostname !== '127.0.0.1', (route) => route.abort())
  await page.goto('/#/library')
}

const cards = (page: Page) => page.getByTestId('catalog-card')
async function savedBooks(page: Page) {
  return page.evaluate(() => (JSON.parse(localStorage.getItem('jessica-profile-v1')!).state.customBooks as Array<{ id: string; catalogId?: string; language?: string; title: string; sourceUrl?: string }>))
}

test('English tracks and ICT media are matched without taking over saved or renamed books', () => {
  for (const [grade, id, standard, name] of [
    [7, 'off-g1-english-second-lang-t1', 'off-g1-english-t1', 'English_sec_lang_prep1_t1.pdf'],
    [8, second, core, 'English_sec_lang_prep2_t1.pdf'],
  ] as const) {
    const choices = officialFor(grade, 'Term 1', 'English')
    expect(choices.map(b => b.id)).toEqual([standard, id])
    expect(officialFor(grade, 'Term 2', 'English').map(b => b.id)).not.toContain(id)
    expect(matchOfficialFilename(name)?.id).toBe(id)
    expect(matchOfficialFilename(entry(standard).url.split('/').at(-1)!)?.id).toBe(standard)
    expect(matchCatalog(detectFromFilename(`Renamed_English_prep${grade - 6}_t1.pdf`))).toBeUndefined()
    expect(ministryEntryFor({ catalogId: standard, grade, term: 'Term 1', subject: 'English', language: 'en' })?.id).toBe(standard)
    expect(ministryEntryFor({ grade, term: 'Term 1', subject: 'English', language: 'en' })).toBeUndefined()
  }
  expect(officialFor(9, 'Term 1', 'English').map(b => b.id)).not.toContain(second)
  expect(matchOfficialFilename('ICT_EN_Prp2_Tr1.pdf')).toMatchObject({ id: ict, language: 'en' })
  expect(matchOfficialFilename('ICT_ARABIC_Prp2_TR1.pdf')).toMatchObject({ language: 'ar' })
  expect(detectFromFilename('Renamed_ICT_ARABIC_Prp2_TR1.pdf')).toMatchObject({ grade: 8, subject: 'ICT', ictMedium: 'ar' })
  const ictMeta = { grade: 8, term: 'Term 1', subject: 'ICT', language: 'en' } as const
  const frenchIct = entry('off-g2-ict-fr-t1')
  expect(ministryEntryFor(ictMeta)).toBeUndefined()
  expect(ministryEntryFor({ ...ictMeta, sourceUrl: frenchIct.url })?.id).toBe(frenchIct.id)
  expect(ministryEntryFor({ ...ictMeta, catalogId: ict, sourceUrl: frenchIct.url })?.id).toBe(ict)
  expect(ministryEntryFor({ ...ictMeta, sourceUrl: 'https://example.com/untested.pdf' })).toBeUndefined()
  expect(matchOfficialFilename('ICT_FR_Prp2_TR1.pdf')).toMatchObject({ language: 'fr' })
  expect(matchCatalog(detectFromFilename('English_Prim1_t1.pdf'))?.id).toBe('off-p1-english-t1')
})

test('an explicit classification on a renamed PDF stays personal and coexists with saved standard English', async ({ page }) => {
  await setup(page, 8)
  await expect(cards(page).filter({ hasText: entry(second).title }).getByRole('link', { name: 'Download PDF' })).toHaveAttribute('href', entry(second).url)
  await expect(cards(page).filter({ hasText: entry(ict).title }).getByRole('link', { name: 'Download PDF' })).toHaveAttribute('href', entry(ict).url)
  await page.getByRole('button', { name: 'Add your own PDF' }).click()
  await page.locator('input[type=file][multiple]').setInputFiles(fixture('Renamed_English_prep2_t1.pdf'))
  const track = page.getByLabel('Official book track')
  await expect(track).toHaveValue('')
  await track.selectOption(second)
  await page.getByRole('button', { name: 'Add to library' }).click()
  await expect.poll(async () => (await savedBooks(page)).length).toBe(2)
  const books = await savedBooks(page)
  expect(books.find(book => book.id === core)?.catalogId).toBe(core)
  const personal = books.find(book => book.id !== core)!
  expect(personal.id).toMatch(/^local-/)
  expect(personal.catalogId).toBeUndefined()
  expect(personal.sourceUrl).toBeUndefined()
})

test('same-name PDF and explicit card cannot create a false duplicate in manual import', async ({ page }) => {
  await setup(page, 8)
  const input = page.locator('input[type=file][multiple]')
  await page.getByRole('button', { name: 'Add your own PDF' }).click()
  await input.setInputFiles(fixture(entry(core).url.split('/').at(-1)!))
  await expect(page.getByLabel('Official book track')).toHaveValue(core)
  await page.getByRole('button', { name: 'Add to library' }).click()
  await expect.poll(async () => (await savedBooks(page)).length).toBe(2)
  const card = cards(page).filter({ hasText: entry(second).title })
  await card.getByRole('button', { name: 'Import' }).click()
  await input.setInputFiles(fixture(entry(core).url.split('/').at(-1)!))
  await expect(page.getByRole('dialog').getByLabel('Book title')).toHaveValue(entry(second).title)
  await page.getByRole('button', { name: 'Add to library' }).click()
  await expect.poll(async () => (await savedBooks(page)).length).toBe(3)
  const books = await savedBooks(page)
  expect(books.filter(book => book.catalogId).map(book => book.catalogId)).toEqual([core])
  expect(books.filter(book => book.id.startsWith('local-')).every(book => !book.sourceUrl)).toBe(true)
})

test('batch keeps same-name impostors personal, preserving ICT medium without claiming an official match', async ({ page }) => {
  await setup(page, 8)
  await page.getByRole('button', { name: 'Add your own PDF' }).click()
  await page.locator('input[type=file][multiple]').setInputFiles([
    fixture('ICT_EN_Prp2_Tr1.pdf'), fixture('Renamed_ICT_FR_Prp2_TR1.pdf'), fixture('Renamed_ICT_ARABIC_Prp2_TR1.pdf'),
    fixture('Unclear_ICT_Prp2_Tr1.pdf'),
    fixture(entry(core).url.split('/').at(-1)!), fixture('English_sec_lang_prep2_t1.pdf'),
  ])
  await expect.poll(async () => (await savedBooks(page)).length).toBe(6)
  const books = await savedBooks(page)
  expect(books.filter(book => book.catalogId).map(book => book.catalogId)).toEqual([core])
  expect(books.find(book => book.title === 'ICT EN Prp2 Tr1')?.language).toBe('en')
  expect(books.find(book => book.title === 'Renamed ICT FR Prp2 TR1')?.language).toBe('fr')
  expect(books.find(book => book.title === 'Renamed ICT ARABIC Prp2 TR1')?.language).toBe('ar')
  expect(books.some(book => book.title.startsWith('Unclear ICT'))).toBe(false)
  expect(books.filter(book => book.id.startsWith('local-')).every(book => !book.sourceUrl)).toBe(true)
})


test('personal ICT with no language hint requires a deliberate medium', async ({ page }) => {
  await setup(page, 8)
  await page.getByRole('button', { name: 'Add your own PDF' }).click()
  await page.locator('input[type=file][multiple]').setInputFiles(fixture('Renamed_ICT_Prp2_Tr1.pdf'))
  const save = page.getByRole('button', { name: 'Add to library' })
  await expect(save).toBeDisabled()
  await page.getByLabel('Book language').selectOption('fr')
  await save.click()
  await expect.poll(async () => (await savedBooks(page)).length).toBe(2)
  const book = (await savedBooks(page)).find(book => book.id.startsWith('local-'))!
  expect(book.language).toBe('fr')
  expect(book.catalogId).toBeUndefined()
  expect(book.sourceUrl).toBeUndefined()
})

async function openReplacement(page: Page) {
  await setup(page, 8, [{ ...saved, id: 'saved-track-book', catalogId: second, file: 'local:saved-track-book' }])
  await page.goto('/#/course/saved-track-book')
  await page.getByTestId('book-check-open').click()
  return page.getByTestId('book-check-file')
}

test('replacement refuses a same-name unrelated file before mutating saved book state', async ({ page }) => {
  const input = await openReplacement(page)
  const before = await savedBooks(page)
  await input.setInputFiles(fixture('English_sec_lang_prep2_t1.pdf'))
  await expect(page.getByRole('alert')).toContainText('Your current copy is unchanged')
  await expect(page.getByTestId('book-check-done')).toHaveCount(0)
  expect(await savedBooks(page)).toEqual(before)
})

test('replacement accepts the actual verified Ministry PDF without changing the saved identity', async ({ page }) => {
  const officialPdf = process.env.JESSICA_VERIFIED_PREP2_ESL
  test.skip(!officialPdf, 'Local full-PDF regression; use the verified Ministry download, not a synthetic fixture')
  test.setTimeout(120_000)
  const input = await openReplacement(page)
  await input.setInputFiles(officialPdf!)
  await expect(page.getByTestId('book-check-done')).toContainText('61 pages', { timeout: 90_000 })
  const book = (await savedBooks(page)).find(item => item.id === 'saved-track-book')!
  expect(book.catalogId).toBe(second)
  expect(book.sourceUrl).toBe(entry(second).url)
  const digest = () => page.evaluate(async () => {
    const database = await new Promise<IDBDatabase>((resolve, reject) => {
      const r = indexedDB.open('jessica-db')
      r.onsuccess = () => resolve(r.result)
      r.onerror = () => reject(r.error)
    })
    try {
      const bytes = await new Promise<Uint8Array>((resolve, reject) => {
        const r = database.transaction('kv').objectStore('kv').get('pdf:saved-track-book')
        r.onsuccess = () => resolve(r.result)
        r.onerror = () => reject(r.error)
      })
      return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new Uint8Array(bytes))), b => b.toString(16).padStart(2, '0')).join('')
    } finally { database.close() }
  })
  const storage = () => page.evaluate(() => JSON.parse(localStorage.getItem('jessica-profile-v1')!).state.bookProgress)
  const cache = () => page.evaluate(async () => {
    const database = await new Promise<IDBDatabase>((resolve, reject) => {
      const r = indexedDB.open('jessica-db')
      r.onsuccess = () => resolve(r.result)
      r.onerror = () => reject(r.error)
    })
    try {
      return await new Promise<unknown>((resolve, reject) => {
        const r = database.transaction('kv').objectStore('kv').get('chapter:saved-track-book')
        r.onsuccess = () => resolve(r.result)
        r.onerror = () => reject(r.error)
      })
    } finally { database.close() }
  })
  const before = await storage()
  const beforeBooks = await savedBooks(page)
  const beforeCache = await cache()
  expect(beforeCache).toBeTruthy()
  expect(await digest()).toBe('8060734ea097ec8f9f3d491aa2df096a441d07e3d9978d7b03c6f16f9447ce02')
  await input.setInputFiles(fixture('English_sec_lang_prep2_t1.pdf'))
  await expect(page.getByRole('alert')).toContainText('Your current copy is unchanged')
  expect(await storage()).toEqual(before)
  expect(await savedBooks(page)).toEqual(beforeBooks)
  expect(await cache()).toEqual(beforeCache)
  expect(await digest()).toBe('8060734ea097ec8f9f3d491aa2df096a441d07e3d9978d7b03c6f16f9447ce02')
})
