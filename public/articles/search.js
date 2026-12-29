import { articleSearchText, parseArticleQuery, matchesArticle } from './search-core.mjs'

/* The articles search. It reads one static index built at build time and filters
   it in the browser: nothing about a query is sent anywhere.

   The matching rules live in search-core.mjs so the test can call the same ones
   (idea 260). */
const section = document.getElementById('article-search')
const input = document.getElementById('article-query')
const results = document.getElementById('article-search-results')
const status = document.getElementById('article-search-status')
if (section && input && results && status) {
  const indexUrl = new URL('search-index.json', import.meta.url)
  const say = (ar, en) => {
    const english = document.createElement('span')
    english.lang = 'en'
    english.dir = 'ltr'
    english.textContent = en
    status.replaceChildren(ar, ' / ', english)
  }
  const safe = (item) => item && typeof item.slug === 'string' && /^[a-z0-9_-]+$/.test(item.slug)
    && typeof item.title === 'string' && typeof item.grade_ar === 'string' && typeof item.grade_en === 'string'
    && Number.isInteger(item.grade) && (item.unit === null || Number.isInteger(item.unit))

  let entries = []
  section.hidden = false
  input.disabled = true
  say('جارٍ تحميل فهرس المقالات', 'Loading article index')
  try {
    const response = await fetch(indexUrl, { credentials: 'omit' })
    if (!response.ok) throw new Error('Article index unavailable')
    const index = await response.json()
    if (!Array.isArray(index) || !index.length || !index.every(safe)) throw new Error('Invalid article index')
    entries = index.map((item) => ({ ...item, searchable: articleSearchText(item) }))
  } catch {
    say('البحث غير متاح الآن. تقدر تختار الصف من الروابط.', 'Search is unavailable. Browse by grade above.')
  }

  const draw = () => {
    if (!input.value.trim()) {
      status.replaceChildren()
      results.replaceChildren()
      results.hidden = true
      return
    }
    const query = parseArticleQuery(input.value)
    const found = entries.filter((item) => matchesArticle(item, query, item.searchable))
    results.replaceChildren()
    if (!found.length) {
      results.hidden = true
      say('مفيش مقالات مطابقة', 'No matching articles')
      return
    }
    say(`عدد المقالات: ${found.length.toLocaleString('ar-EG')}`, `${found.length} ${found.length === 1 ? 'article' : 'articles'}`)
    const fragment = document.createDocumentFragment()
    for (const item of found) {
      const row = document.createElement('li')
      const link = document.createElement('a')
      link.href = new URL(`${item.slug}/`, import.meta.url).href
      link.dir = 'auto'
      link.textContent = item.title
      const details = document.createElement('small')
      details.append(item.grade_ar)
      if (item.kind === 'review') {
        details.append(' · مراجعة الترم')
      } else if (Number(item.unit) > 0) {
        const english = document.createElement('bdi')
        english.lang = 'en'
        english.dir = 'ltr'
        english.textContent = `${item.grade_en} · Unit ${item.unit}`
        details.append(` · الوحدة ${item.unit} / `, english)
      }
      row.append(link, document.createElement('br'), details)
      fragment.append(row)
    }
    results.append(fragment)
    results.hidden = false
  }
  // Only a loaded index may enable the box: a 503 has to leave it disabled with
  // the «unavailable» line, the same as before the rules moved into a module.
  if (entries.length) {
    input.disabled = false
    input.addEventListener('input', draw)
    draw()
  }

  // A standalone first visit has no controller. Register the existing app
  // worker; it precaches the article index and the search assets (plus the rest of
  // the app shell), so a later reload works offline.
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register(new URL('../sw.js', import.meta.url)).catch(() => {})
  }
}
