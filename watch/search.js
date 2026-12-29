/* Search every video lesson and grammar page from one static index.
   The index is built at build time from the same data the pages come from, and the
   browser filters it locally: the query never leaves the page, and there is no
   server to ask. The matching rules live in search-core.mjs so the test can call
   the same ones (idea 258). */
import { parseQuery, matches } from './search-core.mjs'

const section = document.getElementById('watch-search')
const input = document.getElementById('watch-query')
const results = document.getElementById('watch-search-results')
const status = document.getElementById('watch-search-status')
if (section && input && results && status) {
  const indexUrl = new URL('search-index.json', import.meta.url)
  const say = (ar) => { status.textContent = ar }
  const safe = (item) => item && typeof item.slug === 'string' && /^[a-z0-9_-]+$/.test(item.slug)
    && typeof item.title === 'string' && typeof item.grade_ar === 'string' && typeof item.grade_en === 'string'
    && Number.isInteger(item.grade) && Number.isInteger(item.unit) && Number.isInteger(item.lesson)
    && typeof item.href === 'string' && /^\.\/[a-z0-9/_-]+\/$/.test(item.href)

  let entries = []
  section.hidden = false
  input.disabled = true
  say('جارٍ تحميل فهرس الفيديوهات…')
  try {
    const response = await fetch(indexUrl, { credentials: 'omit' })
    if (!response.ok) throw new Error('Video index unavailable')
    const index = await response.json()
    if (!Array.isArray(index) || !index.length || !index.every(safe)) throw new Error('Invalid video index')
    entries = index
  } catch {
    say('البحث غير متاح الآن. تقدر تختار الصف من الروابط.')
    input.disabled = false
    throw new Error('search index unavailable')
  }

  const draw = () => {
    const text = input.value.trim()
    results.replaceChildren()
    if (!text) {
      status.replaceChildren()
      results.hidden = true
      return
    }
    const query = parseQuery(text)
    const found = entries.filter((item) => matches(item, query))
    if (!found.length) {
      results.hidden = true
      say('مفيش فيديوهات مطابقة')
      return
    }
    say(`عدد الفيديوهات: ${found.length.toLocaleString('ar-EG')}`)
    const fragment = document.createDocumentFragment()
    for (const { href, title, grade_ar, unit, lesson, kind } of found) {
      const row = document.createElement('li')
      const link = document.createElement('a')
      link.href = new URL(href, import.meta.url).href
      link.dir = 'auto'
      link.textContent = title
      // Arabic only on the row, and a grammar page says so: a grammar video and the
      // book lesson beside it can carry the same title (Yasser on #455).
      const details = document.createElement('small')
      details.textContent = [grade_ar, `الوحدة ${unit}`, lesson > 0 ? `الدرس ${lesson}` : '', kind === 'grammar' ? 'قواعد' : '']
        .filter(Boolean).join(' · ')
      row.append(link, document.createElement('br'), details)
      fragment.append(row)
    }
    results.append(fragment)
    results.hidden = false
  }
  input.disabled = false
  input.addEventListener('input', draw)
  draw()
}
