/* The matching rules for the /watch/ search, in one place so the page and the test
   use the same ones. Pure functions only: nothing here touches the DOM or the
   network, so a test can call them directly (idea 258). */

const AR_DIGITS = { '٠': '0', '١': '1', '٢': '2', '٣': '3', '٤': '4', '٥': '5', '٦': '6', '٧': '7', '٨': '8', '٩': '9' }

/* The letters a pupil types are not always the letters on the page: «المدرسه» for
   «المدرسة», «احمد» for «أحمد». Fold them, and fold the Arabic-Indic digits, so a
   query matches what the reader meant. */
export function normalize(value) {
  return String(value ?? '').normalize('NFKD').toLowerCase()
    .replace(/\p{M}|ـ/gu, '')
    .replace(/[٠-٩۰-۹]/g, (digit) => AR_DIGITS[digit] ?? digit)
    .replace(/[أإآٱ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي')
    .replace(/ؤ/g, 'و').replace(/ئ/g, 'ي')
    .replace(/[\u200f\u200e]/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ').trim()
}

/* Everything a single entry can be found by: its title, its English slug, its
   grade in both languages, and its unit. The lesson number is not in here — it is
   filtered as a number, so «درس 2» cannot match «المدرسة» or «الوحدة 2». */
export function searchText(item) {
  return normalize([
    item.title,
    String(item.slug || '').replace(/-/g, ' '),
    item.grade_ar,
    item.grade_en,
    `grade ${item.grade}`,
    `الصف ${item.grade}`,
    `unit ${item.unit}`,
    `الوحدة ${item.unit}`,
    `وحدة ${item.unit}`,
    item.kind === 'grammar' ? 'قواعد grammar' : '',
  ].join(' '))
}

/* «الوحدة 3 درس 2», «unit 3 lesson 2», «الصف 8», «درس 2», «الصف الأول الإعدادي»:
   the numbers and the spelled grades are filters, never words. Reading them as
   filters is what stops «درس 2» from matching «المدرسة» and «الوحدة 2», and what
   stops «الصف الأول» from pulling every title that happens to contain «الأول»
   (Yasser on #455). A bare number is a lesson number, so the query is never dead. */
const ORDINALS = { الاول: 1, الثاني: 2, الثالث: 3, الرابع: 4, الخامس: 5, السادس: 6 }
/* Stage words are matched against already-normalized text, so their keys must be
   spelled the way normalize writes them (ئ folds to ي). test-watch-search-query.mjs
   checks that every key survives normalize unchanged. */
const STAGES = { الابتدايي: 0, الاعدادي: 6 }

export function parseQuery(text) {
  let rest = normalize(text)
  const take = (re) => {
    const m = rest.match(re)
    if (!m) return null
    rest = rest.replace(m[0], ' ')
    return m
  }
  let grades = null
  // A spelled grade first: «الصف الأول الإعدادي» must not be read as grade 1.
  const spelled = take(/(?:^| )(?:الصف|صف) ?(الاول|الثاني|الثالث|الرابع|الخامس|السادس)(?: (الابتدايي|الاعدادي))?(?= |$)/)
  if (spelled) {
    const n = ORDINALS[spelled[1]]
    const stage = spelled[2] ? STAGES[spelled[2]] : null
    grades = stage === null ? [n, n + 6] : [n + stage]
  }
  const unit = take(/(?:^| )(?:unit|الوحده|وحده) (\d+)(?= |$)/)
  const lesson = take(/(?:^| )(?:lesson|الدرس|درس|الجزء) (\d+)(?= |$)/)
  if (!grades) {
    const g = take(/(?:^| )(?:grade|الصف) (\d+)(?= |$)/)
    if (g) grades = [Number(g[1])]
  }
  let words = rest.split(' ').filter(Boolean)
  let slug = null
  const slugWord = words.find((w) => /^[a-z0-9]+(?:-[a-z0-9]+)+$/.test(w))
  if (slugWord) { slug = slugWord; words = words.filter((w) => w !== slugWord) }
  const unitN = unit ? Number(unit[1]) : null
  const lessonN = lesson ? Number(lesson[1]) : null
  if (unitN === null && lessonN === null && !grades && !slug && words.length === 1 && /^\d+$/.test(words[0])) {
    return { unit: null, lesson: Number(words[0]), grades: null, slug: null, words: [] }
  }
  return { unit: unitN, lesson: lessonN, grades, slug, words }
}

export function matches(item, query) {
  if (query.unit !== null && Number(item.unit) !== query.unit) return false
  if (query.lesson !== null && Number(item.lesson) !== query.lesson) return false
  if (query.grades && !query.grades.includes(Number(item.grade))) return false
  if (query.slug && !String(item.slug).includes(query.slug)) return false
  if (query.words.length) {
    const hay = searchText(item)
    if (!query.words.every((word) => hay.includes(word))) return false
  }
  return true
}
