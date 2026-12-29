/* The matching rules for the /articles/ search, in one place so the page and the
   test use the same ones. Pure functions only: nothing here touches the DOM or the
   network, so a test can call them directly (the same split as /watch/).

   The grade, unit and lesson parsing is not written again here: it comes from
   ../watch/search-core.mjs, so «الصف الأول الإعدادي» reads as grade 7 in both
   searches instead of falling through as the word «الأول», which every review
   title contains (Ibrahim on #458). What is local to articles: the term
   («الترم الأول/الثاني»), the lesson number taken from the slug, and the review
   rows, which have no unit and so contribute no unit words. */
import { normalize, parseQuery } from '../watch/search-core.mjs'

const TERM = /(?:^| )(?:الترم|term) (الاول|الاولي|الثاني|الثانيه)(?= |$)/
const TERM_NUM = { الاول: 1, الاولي: 1, الثاني: 2, الثانيه: 2 }

/* Everything an entry can be found by. A row with no unit (a review) adds no unit
   words, so «الوحدة 0» can never match it. */
export function articleSearchText(item) {
  const unit = Number(item.unit)
  return normalize([
    item.title,
    String(item.slug || '').replace(/-/g, ' '),
    item.grade_ar,
    item.grade_en,
    `grade ${item.grade}`,
    `الصف ${item.grade}`,
    unit > 0 ? `unit ${unit} الوحده ${unit} وحده ${unit}` : '',
    item.kind === 'review' ? 'مراجعه review' : '',
  ].join(' '))
}

export function lessonOf(slug) {
  const m = /-l(\d+)$/.exec(String(slug))
  return m ? Number(m[1]) : null
}

/* The core query plus the term filter, which only articles have. */
export function parseArticleQuery(text) {
  let rest = normalize(text)
  let term = null
  const hit = rest.match(TERM)
  if (hit) {
    term = TERM_NUM[hit[1]]
    rest = rest.replace(TERM, ' ')
  }
  return { ...parseQuery(rest), term }
}

export function matchesArticle(item, query, searchable = articleSearchText(item)) {
  if (query.term !== null && Number(item.term) !== query.term) return false
  // A review has no unit: Number(null) is 0, so «الوحدة 0» would reach all four.
  if (query.unit !== null && (item.unit === null || Number(item.unit) !== query.unit)) return false
  if (query.lesson !== null && lessonOf(item.slug) !== query.lesson) return false
  if (query.grades && !query.grades.includes(Number(item.grade))) return false
  if (query.slug && !String(item.slug).includes(query.slug)) return false
  return query.words.every((word) => searchable.includes(word))
}
