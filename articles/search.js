(async () => {
  const section = document.getElementById('article-search')
  const input = document.getElementById('article-query')
  const results = document.getElementById('article-search-results')
  const status = document.getElementById('article-search-status')
  const script = document.currentScript
  if (!section || !input || !results || !status || !script) return

  const normalize = (value) => value.normalize('NFKD').toLowerCase()
    .replace(/\p{M}|ـ/gu, '').replace(/ى/g, 'ي')
    .replace(/[٠-٩۰-۹]/g, (digit) => String(digit.charCodeAt(0) & 15))
    .replace(/[^\p{L}\p{N}]+/gu, ' ').trim()
  const say = (ar, en) => {
    const english = document.createElement('span')
    english.lang = 'en'
    english.dir = 'ltr'
    english.textContent = en
    status.replaceChildren(ar, ' / ', english)
  }
  const safe = (item) => item && typeof item.slug === 'string' && /^[a-z0-9_-]+$/.test(item.slug)
    && typeof item.title === 'string' && typeof item.grade_ar === 'string' && typeof item.grade_en === 'string'
    && Number.isInteger(item.grade) && Number.isInteger(item.unit)
  let entries = []
  section.hidden = false
  input.disabled = true
  say('جارٍ تحميل فهرس المقالات', 'Loading article index')
  try {
    const response = await fetch(new URL('search-index.json', script.src), { credentials: 'omit' })
    if (!response.ok) throw new Error('Article index unavailable')
    const index = await response.json()
    if (!Array.isArray(index) || !index.length || !index.every(safe)) throw new Error('Invalid article index')
    entries = index.map((item) => ({ ...item, searchable: normalize(
      `${item.title} ${item.grade_ar} ${item.grade_en} grade ${item.grade} الصف ${item.grade} unit ${item.unit} الوحدة ${item.unit} وحدة`,
    ) }))
  } catch {
    say('البحث غير متاح الآن. تقدر تختار الصف من الروابط.', 'Search is unavailable. Browse by grade above.')
    return
  }

  const draw = () => {
    const text = normalize(input.value)
    // Treat numbered filters as pairs, so "unit 1" cannot match a grade 1
    // lesson from a different unit merely because both tokens are present.
    const collect = (re) => { const out = []; let m; while ((m = re.exec(text))) out.push(m); return out }
    const units = collect(/(?:^| )(?:unit|الوحدة|وحدة) (\d+)(?= |$)/g)
    const grades = collect(/(?:^| )(primary|prep|grade|الصف) (\d+)(?= |$)/g)
    const words = text.replace(/(?:^| )(?:unit|الوحدة|وحدة|primary|prep|grade|الصف) \d+(?= |$)/g, ' ')
      .split(' ').filter(Boolean)
    results.replaceChildren()
    if (!text) {
      status.replaceChildren()
      results.hidden = true
      return
    }
    const found = entries.filter((item) => units.every(([, unit]) => item.unit === Number(unit))
      && grades.every(([, stage, grade]) => stage === 'primary' || stage === 'prep'
        ? normalize(item.grade_en) === `${stage} ${grade}` : item.grade === Number(grade))
      && words.every((word) => item.searchable.includes(word)))
    if (!found.length) {
      results.hidden = true
      say('مفيش مقالات مطابقة', 'No matching articles')
      return
    }
    say(`عدد المقالات: ${found.length.toLocaleString('ar-EG')}`, `${found.length} ${found.length === 1 ? 'article' : 'articles'}`)
    const fragment = document.createDocumentFragment()
    for (const { slug, title, grade_ar, grade_en, unit } of found) {
      const row = document.createElement('li')
      const link = document.createElement('a')
      link.href = new URL(`${slug}/`, script.src).href
      link.dir = 'auto'
      link.textContent = title
      const details = document.createElement('small')
      const english = document.createElement('bdi')
      english.lang = 'en'
      english.dir = 'ltr'
      english.textContent = `${grade_en} · Unit ${unit}`
      details.append(`${grade_ar} · الوحدة ${unit} / `, english)
      row.append(link, document.createElement('br'), details)
      fragment.append(row)
    }
    results.append(fragment)
    results.hidden = false
  }
  input.disabled = false
  input.addEventListener('input', draw)
  draw()

  // A standalone first visit has no controller. Register the existing app
  // worker; it precaches the article index and the two search assets (plus
  // the normal app shell), so a later reload works offline.
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register(new URL('../sw.js', script.src)).catch(() => {})
  }
})()
