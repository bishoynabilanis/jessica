import type { Book, GradeLevel, LanguageCode, Subject } from '@/types'
import { subjectMeta } from '@/data/books'
import { officialBooks, type OfficialBook } from '@/data/officialBooks'
import { deleteChapterCache, deletePdfBytes, savePdfBytes } from '@/lib/db'
import { detectUnits } from '@/lib/units'

export const SUBJECTS: Subject[] = ['English', 'Arabic', 'German', 'French', 'Science', 'Mathematics', 'Social Studies', 'Religion', 'ICT']

export interface ImportMeta {
  title: string
  subject: Subject
  term: 'Term 1' | 'Term 2'
  grade: GradeLevel
  catalog?: OfficialBook | null
  personalLanguage?: LanguageCode
}

export function languageFor(subject: Subject): LanguageCode {
  const lang = subjectMeta[subject]?.lang || 'en-US'
  if (lang.startsWith('ar')) return 'ar'
  if (lang.startsWith('de')) return 'de'
  if (lang.startsWith('fr')) return 'fr'
  return 'en'
}

export function titleFromFile(name: string) {
  return name
    .replace(/\.pdf$/i, '')
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 90)
}

/** Guess grade, subject and term from an official file name. */
export function detectFromFilename(name: string) {
  const clean = name.toLowerCase().replace(/[%_\-\s]+/g, ' ')
  let grade: GradeLevel | undefined

  // Preparatory 1–3 (internal grades 7–9)
  const prepMatch =
    clean.match(/(?:prep(?:aratory)?|prp|pe)\s*([123])\b/) ||
    clean.match(/\b([123])\s*(?:prep|prp|اعدادي|إعدادي)\b/) ||
    clean.match(/\b(first|second|third)\s*(?:prep|prp)\b/)
  if (prepMatch) {
    const raw = prepMatch[1]
    const index = raw === '1' || raw === 'first' ? 1 : raw === '2' || raw === 'second' ? 2 : 3
    grade = (index + 6) as GradeLevel
  }

  // Primary 1–6
  if (!grade) {
    const primaryMatch =
      clean.match(/(?:primary|prim|p)\s*([1-6])\b/) ||
      clean.match(/\b([1-6])\s*(?:primary|prim)\b/) ||
      clean.match(/\bgrade\s*([1-6])\b/)
    if (primaryMatch) grade = Number(primaryMatch[1]) as GradeLevel
  }

  if (!grade) {
    if (/رابع[ةه]?\s*ابتدائ/.test(name)) grade = 4
    else if (/خامس[ةه]?\s*ابتدائ/.test(name)) grade = 5
    else if (/سادس[ةه]?\s*ابتدائ/.test(name)) grade = 6
    else if (/ثالث[ةه]?\s*ابتدائ/.test(name)) grade = 3
    else if (/ثاني[ةه]?\s*ابتدائ/.test(name)) grade = 2
    else if (/اول[ى]?\s*ابتدائ|أول[ى]?\s*ابتدائ/.test(name)) grade = 1
    else if (/اول[ى]?\s*اعداد|أول[ى]?\s*إعداد/.test(name)) grade = 7
    else if (/ثاني[ةه]?\s*اعداد|ثاني[ةه]?\s*إعداد/.test(name)) grade = 8
    else if (/ثالث[ةه]?\s*اعداد|ثالث[ةه]?\s*إعداد/.test(name)) grade = 9
  }

  let subject: Subject | undefined
  if (/\bict\b/i.test(clean)) subject = 'ICT'
  else if (/(connect|english|eng\b)/i.test(name)) subject = 'English'
  else if (/(arabic|عرب|لغتي|اللغة العربية)/i.test(name)) subject = 'Arabic'
  else if (/(german|deutsch|ألمان|المان)/i.test(name)) subject = 'German'
  else if (/(french|fran[cç]ais|فرنس)/i.test(name)) subject = 'French'
  else if (/(science|sci\b|علوم)/i.test(name)) subject = 'Science'
  else if (/(math|mtah|mathemat|رياض)/i.test(name)) subject = 'Mathematics'
  else if (/(social|studies|دراسات)/i.test(name)) subject = 'Social Studies'

  const term: 'Term 1' | 'Term 2' = /(term\s*2|tr\s*2|_t2|تاني|ثاني\s*ترم)/i.test(name) ? 'Term 2' : 'Term 1'

  const ictMedium: LanguageCode | undefined = subject === 'ICT' ? (
    /\b(ar|arabic)\b/.test(clean) || /عربي/.test(clean) ? 'ar' :
    /\b(fr|french|français)\b/.test(clean) || /فرنسي/.test(clean) ? 'fr' :
    /\b(en|english)\b/.test(clean) || /إنجليزي/.test(clean) ? 'en' : undefined
  ) : undefined
  return { grade, subject, term, ictMedium }
}

type CatalogMeta = { grade?: GradeLevel; subject?: Subject; term?: 'Term 1' | 'Term 2' }

export function catalogChoices(meta: CatalogMeta) {
  return officialBooks.filter(
    (book) => book.grade === meta.grade && book.subject === meta.subject && book.term === (meta.term || 'Term 1'),
  )
}

function protectedTrack(meta: CatalogMeta) {
  return (meta.term || 'Term 1') === 'Term 1' && (
    (meta.subject === 'English' && (meta.grade === 7 || meta.grade === 8))
    || (meta.subject === 'ICT' && meta.grade === 8)
  )
}

export function requiresCatalogChoice(meta: CatalogMeta) {
  return protectedTrack(meta) && catalogChoices(meta).length > 1
}

// SHA-256 and byte length of complete PDFs fetched from the Ministry URLs.
// A changed PDF stays personal until the new edition is independently verified.
const officialTrackFiles: Record<string, readonly [number, string]> = {
  'off-g1-english-t1': [86710509, 'ae57f003b31c0790960f074bae91b922b905e416892e4c0fb82b160ccb8cb2ee'],
  'off-g2-english-t1': [92698181, 'adb8030f96ce8f931ff7bade8eab83c31bda699038b0b9853f9cc8bd66a6b1e0'],
  'off-g1-english-second-lang-t1': [11930633, '2ba73c3a1f9706b3af39b640158ddb9f1472a9b504b42991a06c7dae7a0c4a74'],
  'off-g2-english-second-lang-t1': [20172799, '8060734ea097ec8f9f3d491aa2df096a441d07e3d9978d7b03c6f16f9447ce02'],
  'off-g2-ict-ar-t1': [5674168, '4ee3f82dc40363311fd78a98d1f2d55dee9608168d9fabbd30522e8ffae2b94e'],
  'off-g2-ict-fr-t1': [4696859, 'ff92ac7f27625e6ae719deaed4b91503a88c6b0d18bdb529ace9d40c4c566967'],
  'off-g2-ict-en-t1': [17698085, '53da28a14b6eaf98ff136a1cdf5f7900cd54b7ca3f3ec551ba697c1039dfb98b'],
}

export function hasPinnedOfficialEdition(id?: string) {
  return !!id && Object.prototype.hasOwnProperty.call(officialTrackFiles, id)
}

export async function verifiedImportCatalog(file: File, suggested?: OfficialBook | null) {
  if (!suggested || !protectedTrack(suggested)) return suggested ?? null
  const expected = officialTrackFiles[suggested.id]
  if (!expected || file.size !== expected[0] || !globalThis.crypto?.subtle) return null
  try {
    const digest = await globalThis.crypto.subtle.digest('SHA-256', await file.arrayBuffer())
    const hex = Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('')
    return hex === expected[1] ? suggested : null
  } catch {
    return null
  }
}

export function matchOfficialFilename(name: string) {
  const matches = officialBooks.filter((book) => {
    const filename = book.url.split('/').at(-1)
    return filename && decodeURIComponent(filename).toLowerCase() === name.toLowerCase()
  })
  return matches.length === 1 && protectedTrack(matches[0]) ? matches[0] : undefined
}

export function matchCatalog(meta: CatalogMeta, name?: string) {
  const choices = catalogChoices(meta)
  const exact = name ? matchOfficialFilename(name) : undefined
  if (exact && choices.some((choice) => choice.id === exact.id)) return exact
  return requiresCatalogChoice(meta) ? undefined : choices[0]
}

export interface ImportResult {
  book: Book
  meta: ImportMeta
}

/**
 * Read a PDF, store its bytes and index every page locally.
 * Cleans up partial data when something fails.
 */
export async function importPdfFile(
  file: File,
  meta: ImportMeta,
  onProgress?: (page: number, total: number) => void,
): Promise<Book> {
  const id = meta.catalog?.id || `local-${crypto.randomUUID()}`
  let stored = false
  try {
    const bytes = new Uint8Array(await file.arrayBuffer())
    await savePdfBytes(id, bytes)
    stored = true

    const chapter = await (await import('@/lib/pdf')).extractChapterFromBytes(bytes, id, onProgress)
    const pageCount = chapter.pages.length
    const units = detectUnits(chapter.pages, pageCount)
    const subject = meta.subject
    const subjectInfo = subjectMeta[subject] || { emoji: '📚', color: '#21e6c9' }

    return {
      id,
      title: meta.title.trim() || titleFromFile(file.name),
      subject,
      language: meta.catalog?.language || meta.personalLanguage || languageFor(subject),
      emoji: subjectInfo.emoji,
      accent: subjectInfo.color,
      term: meta.term,
      description: 'Added from your device · text stays local.',
      file: `local:${id}`,
      pageCount,
      grade: meta.grade,
      custom: true,
      catalogId: meta.catalog?.id,
      sourceUrl: meta.catalog?.url,
      sizeMb: Number((file.size / (1024 * 1024)).toFixed(1)),
      units,
    }
  } catch (err) {
    if (stored) {
      await deletePdfBytes(id)
      await deleteChapterCache(id)
    }
    throw err
  }
}
