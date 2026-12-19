/**
 * The one place that decides whether a lesson page may link back to a subject
 * page. A link is emitted only when the entry names a subject we support AND
 * that subject page really exists for the entry's grade. There is no default:
 * an entry without an explicit subject gets no link, and an unsupported or
 * not-yet-built subject gets no link, rather than a blank or a 404.
 */
import fs from 'node:fs'

export const GRADE_SLUG = {
  1: 'primary-1', 2: 'primary-2', 3: 'primary-3', 4: 'primary-4', 5: 'primary-5',
  6: 'primary-6', 7: 'prep-1', 8: 'prep-2', 9: 'prep-3',
}

// The Arabic name each subject page calls itself.
export const SUBJECT_AR = {
  arabic: 'عربي',
  english: 'إنجليزي',
  french: 'فرنساوي',
  math: 'رياضيات',
  science: 'علوم',
  'social-studies': 'دراسات اجتماعية',
}

export const GRADE_ROOT = 'public/welcome/grades'

/** The subject page for (grade, subject), or null when there is no such page. */
export function subjectDestination(grade, subject, root = GRADE_ROOT) {
  const slug = GRADE_SLUG[Number(grade)]
  if (!slug) return null
  if (typeof subject !== 'string' || !Object.hasOwn(SUBJECT_AR, subject)) return null
  if (!fs.existsSync(`${root}/${slug}/${subject}/index.html`)) return null
  return { slug, subject }
}

/** {url, label} for a lesson entry, or null when no subject page backs it. */
export function subjectLink(video, { base, gradeAr, root = GRADE_ROOT } = {}) {
  const dest = subjectDestination(video.grade, video.subject, root)
  if (!dest) return null
  return {
    url: `${base}/welcome/grades/${dest.slug}/${dest.subject}/`,
    label: `كتاب ${SUBJECT_AR[dest.subject]} ${gradeAr ?? ''} وشرحه`.replace(/\s+/g, ' ').trim(),
  }
}
