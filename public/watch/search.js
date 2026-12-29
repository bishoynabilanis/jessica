/* Search every video lesson and grammar page from one static index.
   The index is built at build time from the same data the pages come from, and the
   browser filters it locally: the query never leaves the page, and there is no
   server to ask (idea 258, same shape as the articles search). */
(async () => {
  const section = document.getElementById('watch-search')
  const input = document.getElementById('watch-query')
  const results = document.getElementById('watch-search-results')
  const status = document.getElementById('watch-search-status')
  const script = document.currentScript
  if (!section || !input || !results || !status || !script) return

  const normalize = (value) => value.normalize('NFKD').toLowerCase()
    .replace(/\p{M}|ـ/gu, '').replace(/ى/g, 'ي')
    .replace(/[٠-٩۰-۹]/g, (digit) => String(digit.charCodeAt(0) & 15))
    .replace(/[^\p{L}\p{N}]+/gu, ' ').trim()
  // Arabic only: this is a page for pupils, and the helper line above it is Arabic too.
  const say = (ar) => { status.textContent = ar }
  const safe = (item) => item && typeof item.slug === 'string' && /^[a-z0-9_-]+$/.test(item.slug)
    && typeof item.title === 'string' && typeof item.grade_ar === 'string' && typeof item.grade_en === 'string'
    && Number.isInteger(item.grade) && Number.isInteger(item.unit)
    && typeof item.href === 'string' && /^\.\/[a-z0-9\/_-]+\/$/.test(item.href)
  let entries = []
  section.hidden = false
  input.disabled = true
  say('جارٍ تحميل فهرس الفيديوهات…')
  try {
    const response = await fetch(new URL('search-index.json', script.src), { credentials: 'omit' })
    if (!response.ok) throw new Error('Video index unavailable')
    const index = await response.json()
    if (!Array.isArray(index) || !index.length || !index.every(safe)) throw new Error('Invalid video index')
    entries = index.map((item) => ({ ...item, searchable: normalize(
      `${item.title} ${item.slug.replace(/-/g, ' ')} ${item.grade_ar} ${item.grade_en} grade ${item.grade} الصف ${item.grade} unit ${item.unit} الوحدة ${item.unit} وحدة ${item.kind === 'grammar' ? 'قواعد grammar' : ''}`,
    ) }))
  } catch {
    say('البحث غير متاح الآن. تقدر تختار الصف من الروابط.')
    return
  }

  const draw = () => {
    const text = normalize(input.value)
    const collect = (re) => { const out = []; let m; while ((m = re.exec(text))) out.push(m); return out }
    const units = collect(/(?:^| )(?:unit|الوحدة|وحدة) (\d+)(?= |$)/g)
    const grades = collect(/(?:^| )(?:primary|prep|grade|الصف) (\d+)(?= |$)/g)
    const words = text.replace(/(?:^| )(?:unit|الوحدة|وحدة|primary|prep|grade|الصف) \d+(?= |$)/g, ' ')
      .split(' ').filter(Boolean)
    results.replaceChildren()
    if (!text) {
      status.replaceChildren()
      results.hidden = true
      return
    }
    const found = entries.filter((item) => units.every(([, unit]) => item.unit === Number(unit))
      && grades.every(([, grade]) => item.grade === Number(grade))
      && words.every((word) => item.searchable.includes(word)))
    if (!found.length) {
      results.hidden = true
      say('مفيش فيديوهات مطابقة')
      return
    }
    say(`عدد الفيديوهات: ${found.length.toLocaleString('ar-EG')}`)
    const fragment = document.createDocumentFragment()
    for (const { href, title, grade_ar, unit } of found) {
      const row = document.createElement('li')
      const link = document.createElement('a')
      link.href = new URL(href, script.src).href
      link.dir = 'auto'
      link.textContent = title
      // Arabic only on the row: the English terms stay in the index, so they still
      // find the video without being printed beside every result.
      const details = document.createElement('small')
      details.textContent = `${grade_ar} · الوحدة ${unit}`
      row.append(link, document.createElement('br'), details)
      fragment.append(row)
    }
    results.append(fragment)
    results.hidden = false
  }
  input.disabled = false
  input.addEventListener('input', draw)
  draw()
})()
