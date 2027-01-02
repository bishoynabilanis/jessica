/**
 * The phrase a lesson page uses for its place in the book: «الوحدة N» for a
 * numbered unit lesson, «مراجعة N» for a review lesson. A review has no unit
 * number, so it must never reach the page as «الوحدة null».
 */
export function unitLabel(video) {
  if (video.review !== undefined && video.review !== null) {
    if (!Number.isInteger(video.review) || video.review < 1) {
      throw new Error(`watch-labels: invalid review number ${JSON.stringify(video.review)} for ${video.id}`)
    }
    // A review has no unit of its own; the book puts it after a named unit, and
    // the page says which one so the reader never reads it as a unit of its own.
    if (Number.isInteger(video.reviewAfter) && video.reviewAfter > 0) {
      return `مراجعة ${video.review} · بعد الوحدة ${video.reviewAfter}`
    }
    return `مراجعة ${video.review}`
  }
  if (!Number.isInteger(video.unit)) {
    throw new Error(`watch-labels: ${video.id} needs a unit number or a review number`)
  }
  return `الوحدة ${video.unit}`
}

/**
 * A review heading already says «مراجعة N», so the lesson title must not say it
 * again. Data may carry "مراجعة 1 - الدرس الأول"; the heading shows "الدرس الأول".
 */
import { SUBJECT_AR } from './subject-links.mjs'

const ARABIC_DIGITS = '٠١٢٣٤٥٦٧٨٩'
const EXTENDED_DIGITS = '۰۱۲۳۴۵۶۷۸۹'
/** The same number written with Arabic-Indic or Persian digits, as a Latin one. */
export function latinDigits(text) {
  return String(text).replace(/[٠-٩۰-۹]/g, (d) => {
    const i = ARABIC_DIGITS.indexOf(d)
    return String(i >= 0 ? i : EXTENDED_DIGITS.indexOf(d))
  })
}

export function lessonTitle(video) {
  const title = String(video.titleAr ?? '')
  if (video.review === undefined || video.review === null) return title
  // A title may write its review number in Arabic-Indic digits («مراجعة ١»).
  const normalised = latinDigits(title)
  const strip = new RegExp(`^\\s*مراجعة\\s*${video.review}\\s*(?:[-–—:،]\\s*)?`)
  // A title that is only its review label leaves nothing to add to the heading.
  return normalised.replace(strip, '').trim()
}

/**
 * The heading over the lesson list at the bottom of a page. A review page lists
 * the other lessons of its review, and repeating the after-unit clause there
 * would read as if the unit itself were the list's subject.
 */
export function unitSectionLabel(video) {
  if (video.review !== undefined && video.review !== null) return `مراجعة ${video.review}`
  return unitLabel(video)
}

/** The one nonempty title a surface can use: the lesson title, or its place in the book. */
export function displayTitle(video) {
  return lessonTitle(video) || unitLabel(video)
}

const LABEL_FALLBACK = 'شرح قواعد إنجليزي'

/**
 * «الدرس N» for a numbered lesson, so the page says which lesson of the unit it
 * is. A review lesson has no lesson number and gets nothing here: its own label
 * already carries «مراجعة N».
 */
export function lessonNumberLabel(video) {
  if (video.review !== undefined && video.review !== null) return ''
  if (!Number.isInteger(video.lesson) || video.lesson < 1) return ''
  return `الدرس ${video.lesson}`
}

/**
 * The unit segment as one unbreakable run: «الوحدة 1 · الدرس 4». Non-breaking
 * spaces keep the unit and its lesson number on the same line in a <title>, an
 * <h1> or a social card, where a plain space lets the number wrap alone.
 */
export function unitSegment(video) {
  // Every space inside the labels is non-breaking too: «الوحدة 1» must not
  // separate from its number, or the number wraps away from the word it belongs
  // to even when the dot is bound.
  const glue = (text) => String(text).replace(/ /g, '\u00A0')
  const lessonNo = lessonNumberLabel(video)
  // A review segment carries no lesson number, so it keeps its plain spaces and
  // stays byte-identical to what the review pages already publish.
  if (!lessonNo) return unitLabel(video)
  return `${glue(unitLabel(video))}\u00A0·\u00A0${glue(lessonNo)}`
}

/** «label | grade | unit-or-review | lesson» with empty parts dropped, never a blank segment. */
export function pageTitle(video, gradeAr) {
  return [video.label ?? LABEL_FALLBACK, gradeAr, unitSegment(video), lessonTitle(video)]
    .filter((part) => part !== undefined && part !== null && String(part).trim() !== '')
    .join(' | ')
}

/** Social title: the lesson name (or its book place), the grade, and the unit when a lesson names it. */
export function ogTitle(video, gradeAr) {
  const title = lessonTitle(video)
  return [`شرح ${displayTitle(video)}`, gradeAr, title ? unitSegment(video) : null]
    .filter((part) => part !== undefined && part !== null && String(part).trim() !== '')
    .join(' | ')
}

/**
 * The <title> text of a lesson page: the lesson name first, then its subject and
 * grade, then its place in the book.
 *
 * Google truncates a title link to fit the device width and warns against
 * boilerplate titles that differ by one piece of information only. The old order
 * put the generic «شرح درس إنجليزي» first and the lesson name last, so the only
 * part that tells two pages apart was the part that got cut. This order puts the
 * name first and drops the repeated brand suffix, which the result already shows
 * as the site name. Title text only: the <h1>, the social card and the page body
 * keep the long form.
 *
 * The subject comes from the entry itself, so a science lesson says «علوم» and is
 * never labelled English. A review names its review number, not its after-unit
 * clause, which would add a clause that says nothing about this page.
 */
export function searchTitle(video, gradeAr) {
  const subject = SUBJECT_AR[video.subject] ?? SUBJECT_AR.english
  const isReview = video.review !== undefined && video.review !== null
  const name = isReview ? reviewName(video) : lessonTitle(video)
  // A name that already says which unit it belongs to («ركن التقييم في الوحدة
  // الرابعة», «مراجعة الوحدة الأولى») must not repeat the unit after it. A bare
  // «الوحدة» does not name one: «خريطة الوحدة» is a unit map, and dropping the
  // unit from it would leave the page without its place in the book.
  const namesUnit = /الوحدة\s+(الأولى|الثانية|الثالثة|الرابعة|الخامسة|السادسة|السابعة|الثامنة|\d)/.test(name)
  const place = isReview || namesUnit
    ? ''
    : (Number.isInteger(video.unit) ? `الوحدة ${video.unit}` : '')
  const lessonNo = place ? lessonNumberLabel(video) : ''
  const bookPart = [place, lessonNo].filter(Boolean).join(' ')
  // One dash is a separator; a second one in the same title reads as a list.
  // A review's dash is ours («مراجعة 1 — الدرس 1»), so it keeps the em dash
  // before the subject; only a dash that came in with the name forces the dot.
  const sep = name.includes('—') && !isReview ? ' · ' : ' — '
  const head = [name, [subject, gradeAr].filter(Boolean).join(' ')].filter(Boolean).join(sep)
  return bookPart ? `${head} · ${bookPart}` : head
}

/**
 * A review's search name: «مراجعة N — الدرس M», built from the entry's own
 * numbers rather than from the title text. The title may spell it "Review 1
 * Lesson 1", "Review 1" or "Review 2 — Lesson 1", and any words it adds beyond
 * the numbers («The Story») are kept in parentheses so nothing is lost.
 */
function reviewName(video) {
  const parts = [`مراجعة ${video.review}`]
  if (Number.isInteger(video.lesson) && video.lesson > 0) parts.push(`الدرس ${video.lesson}`)
  const title = lessonTitle(video)
  const extra = title
    .replace(new RegExp(`^Review\\s*${video.review}\\s*(?:[—–-]|:)?\\s*`, 'i'), '')
    .replace(new RegExp(`^Lesson\\s*${video.lesson}\\b\\s*`, 'i'), '')
    .replace(/^[—–-]\s*/, '')
    .trim()
  const name = parts.join(' — ')
  return extra ? `${name} (${extra})` : name
}

/**
 * A subject label for the watch index row, so a science lesson inside an English
 * grade section says so. It sits immediately before the lesson title, as a
 * compact label, so a wrapped row never ends on a separator. English is the
 * default row and stays untagged; the subject must be explicit.
 */
export function subjectName(video) {
  const subject = video.subject
  if (typeof subject !== 'string' || subject === '' || subject === 'english') return ''
  return SUBJECT_AR[subject] ?? subject
}
