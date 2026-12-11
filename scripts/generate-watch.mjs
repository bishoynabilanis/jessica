import fs from 'node:fs'
import path from 'node:path'
import { VIDEOS } from './watch-videos-data.mjs'

/**
 * Builds the static /watch/<id>/ pages (one per published YouTube lesson
 * video), the /watch/ index, and the video:video entries in
 * public/sitemap.xml. Runs in `npm run content` before
 * generate-html-sitemap.mjs so the human sitemap picks the pages up.
 *
 * Pages come from scripts/watch-template.html with {{PLACEHOLDER}} filling.
 * Everything the template needs is derived from one entry in
 * scripts/watch-videos-data.mjs; the duration comes from the entry's
 * durationSec. Only entries marked local probe their notebook mp4 (mvhd box)
 * as a fallback — YouTube-backed entries never look up local files, because
 * public/grammar/<id>.* belongs to the grammar notebook, whose p3-t1-* ids
 * are Primary 3 while the watch p3-t1-* ids are Prep 3. Entries marked
 * unavailable render scripts/watch-unavailable-template.html instead (no
 * iframe, no VideoObject) and are excluded from the video sitemap.
 */

const BASE = 'https://bishoynabilanis.github.io/jessica'
const TEMPLATE = fs.readFileSync('scripts/watch-template.html', 'utf8')
const UNAVAILABLE_TEMPLATE = fs.readFileSync('scripts/watch-unavailable-template.html', 'utf8')
const SITEMAP = 'public/sitemap.xml'

// id and youtubeId go unescaped into URLs, uploadDate raw into JSON-LD/XML:
// they must be provably safe before a page builds.
const SAFE_ID = /^[A-Za-z0-9_-]+$/
const ISO_TZ = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:[+-]\d{2}:\d{2}|Z)$/
function validateVideo(v) {
  if (!SAFE_ID.test(v.id)) throw new Error(`generate-watch: unsafe id ${JSON.stringify(v.id)}`)
  // A lesson with no published Jessica video keeps a placeholder page instead
  // of embedding an unverified video: no iframe, no VideoObject, no metadata.
  if (v.unavailable) {
    if (!v.titleAr) throw new Error(`generate-watch: unavailable ${v.id} needs titleAr`)
    return
  }
  if (!SAFE_ID.test(v.youtubeId)) throw new Error(`generate-watch: unsafe youtubeId for ${v.id}`)
  if (!ISO_TZ.test(v.uploadDate)) throw new Error(`generate-watch: uploadDate must be ISO 8601 with timezone for ${v.id}`)
  if (Number.isNaN(Date.parse(v.uploadDate))) throw new Error(`generate-watch: uploadDate is not a real date for ${v.id}`)
}

const GRADE_AR = {
  1: 'الأول الابتدائي',
  2: 'الثاني الابتدائي',
  3: 'الثالث الابتدائي',
  4: 'الرابع الابتدائي',
  5: 'الخامس الابتدائي',
  6: 'السادس الابتدائي',
  7: 'الأول الإعدادي',
  8: 'الثاني الإعدادي',
  9: 'الثالث الإعدادي',
}

const escXml = (value) =>
  String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

// Free-text fields (titleAr, summaryAr) must never land raw in markup or
// JSON-LD: a double quote or & would break the attribute / the JSON.
const escText = (value) =>
  String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
const escAttr = (value) => escText(value).replace(/"/g, '&quot;')
// JSON string literal (with quotes) safe to embed in an inline <script>:
// JSON.stringify escapes quotes/backslashes, \u003c stops a </script> breakout.
const escJson = (value) => JSON.stringify(String(value)).replace(/</g, '\\u003c')

/** Duration in seconds from the mp4's mvhd box, or null if unreadable. */
function mp4DurationSec(file) {
  try {
    const buf = fs.readFileSync(file)
    const at = buf.indexOf('mvhd')
    if (at < 0) return null
    const version = buf.readUInt8(at + 4)
    if (version === 1) {
      const timescale = buf.readUInt32BE(at + 24)
      const duration = Number(buf.readBigUInt64BE(at + 28))
      return timescale ? Math.round(duration / timescale) : null
    }
    const timescale = buf.readUInt32BE(at + 16)
    const duration = buf.readUInt32BE(at + 20)
    return timescale ? Math.round(duration / timescale) : null
  } catch {
    return null
  }
}

function isoDuration(sec) {
  const h = Math.floor(sec / 3600)
  const m = Math.floor((sec % 3600) / 60)
  const s = sec % 60
  return `PT${h ? `${h}H` : ''}${m}M${s}S`
}

function shortSummary(full, max = 155) {
  const flat = String(full).replace(/\s+/g, ' ').trim()
  if (flat.length <= max) return flat
  const cut = flat.slice(0, max)
  return `${cut.slice(0, cut.lastIndexOf(' '))}…`
}

function renderTemplate(map, template = TEMPLATE) {
  return template.replace(/\{\{[^}]*\}\}/g, (token) => {
    const key = token.slice(2, -2)
    if (key in map) return map[key]
    throw new Error(`generate-watch: no value for ${token}`)
  })
}

function renderUnavailablePage(video, index) {
  const prev = VIDEOS[index - 1]
  const next = VIDEOS[index + 1]
  const gradeAr = GRADE_AR[video.grade] ?? String(video.grade)
  const title = String(video.titleAr)
  const summary = String(video.summaryAr ?? '')
  const nav = []
  if (prev) nav.push(`<a href="../${prev.id}/">الفيديو السابق</a>`)
  if (next) nav.push(`<a href="../${next.id}/">الفيديو التالي</a>`)
  nav.push('<a href="../">كل الدروس</a>')
  const articleP = fs.existsSync(path.join('public/articles', video.id, 'index.html'))
    ? `<p><a href="${BASE}/articles/${video.id}/">اقرا الشرح مكتوب: ${escText(title)}</a></p>`
    : ''
  return renderTemplate({
    ID: video.id,
    GRADE_AR_TEXT: escText(gradeAr),
    GRADE_AR_ATTR: escAttr(gradeAr),
    UNIT: String(video.unit),
    TITLE_AR_TEXT: escText(title),
    TITLE_AR_ATTR: escAttr(title),
    SUMMARY_FULL_TEXT: escText(summary),
    SUMMARY_SHORT_ATTR: escAttr(shortSummary(summary)),
    NAV_LINKS: nav.join(' | '),
    ARTICLE_P: articleP,
  }, UNAVAILABLE_TEMPLATE)
}

function renderPage(video, index) {
  if (video.unavailable) return renderUnavailablePage(video, index)
  // A YouTube-backed entry uses its declared durationSec and never probes a
  // local file by coincidentally matching id: the grammar notebook owns
  // public/grammar/<id>.mp4 and its p3-t1-* ids are Primary 3, not Prep 3.
  // Only entries explicitly marked local (notebook-native media) may probe.
  const sec = video.durationSec ?? (video.local ? mp4DurationSec(path.join('public/grammar', `${video.id}.mp4`)) : null)
  if (!sec) throw new Error(`generate-watch: no duration for ${video.id} (mp4 missing and no durationSec)`)
  const prev = VIDEOS[index - 1]
  const next = VIDEOS[index + 1]
  const gradeAr = GRADE_AR[video.grade] ?? String(video.grade)
  const title = String(video.titleAr)
  const summary = String(video.summaryAr)
  // Prev/next links only where a neighbour exists (no empty href="..//").
  const nav = []
  if (prev) nav.push(`<a href="../${prev.id}/">الفيديو السابق</a>`)
  if (next) nav.push(`<a href="../${next.id}/">الفيديو التالي</a>`)
  nav.push('<a href="../">كل الدروس</a>')
  // When a written article exists for this same lesson id, link it: the
  // written explanation helps readers and cross-links the two sections.
  const articleP = fs.existsSync(path.join('public/articles', video.id, 'index.html'))
    ? `<p><a href="${BASE}/articles/${video.id}/">اقرا الشرح مكتوب: ${escText(title)}</a></p>`
    : ''
  return renderTemplate({
    ID: video.id,
    YOUTUBE_ID: video.youtubeId,
    GRADE_AR_TEXT: escText(gradeAr),
    GRADE_AR_ATTR: escAttr(gradeAr),
    GRADE_AR_JSON: escJson(gradeAr),
    UNIT: String(video.unit),
    LESSON: String(video.lesson),
    TITLE_AR_TEXT: escText(title),
    TITLE_AR_ATTR: escAttr(title),
    NAME_JSON: escJson(`شرح قواعد إنجليزي | ${gradeAr} | الوحدة ${video.unit} | ${title}`),
    DESCRIPTION_JSON: escJson(summary),
    SUMMARY_FULL_TEXT: escText(summary),
    SUMMARY_SHORT_ATTR: escAttr(shortSummary(summary)),
    UPLOAD_DATE_ISO_WITH_TZ: video.uploadDate,
    ISO_DURATION: isoDuration(sec),
    NAV_LINKS: nav.join(' | '),
    ARTICLE_P: articleP,
  })
}

function renderIndex() {
  const groups = new Map()
  for (const v of VIDEOS) {
    const label = GRADE_AR[v.grade] ?? String(v.grade)
    if (!groups.has(label)) groups.set(label, [])
    groups.get(label).push(v)
  }
  const sections = [...groups.entries()]
    .map(
      ([label, items]) => `  <section>
    <h2>${label}</h2>
    <ul>
${items.map((v) => `      <li><a href="./${v.id}/">الوحدة ${v.unit} · الجزء ${v.lesson} · ${escText(v.titleAr)}</a>${v.unavailable ? ' (الفيديو غير متاح)' : ''}</li>`).join('\n')}
    </ul>
  </section>`,
    )
    .join('\n')
  const body = VIDEOS.length
    ? sections
    : '  <p>دروس الفيديو بتتضاف هنا أول بأول - تابعونا.</p>'
  return `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>كل دروس الفيديو - Jessica</title>
<meta name="description" content="كل دروس شرح قواعد الإنجليزي بالفيديو حسب منهج وزارة التربية والتعليم المصرية - Jessica" />
<link rel="canonical" href="${BASE}/watch/" />
<meta property="og:type" content="website" />
<meta property="og:title" content="كل دروس الفيديو - Jessica" />
<meta property="og:description" content="كل دروس شرح قواعد الإنجليزي بالفيديو حسب منهج وزارة التربية والتعليم المصرية - Jessica" />
<meta property="og:url" content="${BASE}/watch/" />
<meta property="og:image" content="${BASE}/og.jpg" />
<meta name="twitter:card" content="summary_large_image" />
</head>
<body>
<main>
  <h1>كل دروس الفيديو</h1>
${body}
  <p><a href="../">تطبيق جيسيكا</a> | <a href="https://www.youtube.com/@JessicaEduEG">قناة جيسيكا على يوتيوب</a></p>
</main>
</body>
</html>
`
}

function sitemapEntries() {
  const today = new Date().toISOString().slice(0, 10)
  const blocks = [
    `<url>
  <loc>${BASE}/watch/</loc>
  <lastmod>${today}</lastmod>
</url>`,
  ]
  for (const v of VIDEOS) {
    if (v.unavailable) continue
    // Same rule as renderPage: declared durationSec wins; probing is for local entries only.
    const sec = v.durationSec ?? (v.local ? mp4DurationSec(path.join('public/grammar', `${v.id}.mp4`)) : null)
    const date = v.uploadDate.slice(0, 10)
    blocks.push(`<url>
  <loc>${BASE}/watch/${v.id}/</loc>
  <lastmod>${date}</lastmod>
  <video:video>
    <video:thumbnail_loc>https://i.ytimg.com/vi/${escXml(v.youtubeId)}/maxresdefault.jpg</video:thumbnail_loc>
    <video:title>شرح قواعد إنجليزي | ${escXml(GRADE_AR[v.grade] ?? v.grade)} | الوحدة ${v.unit} | ${escXml(v.titleAr)}</video:title>
    <video:description>${escXml(v.summaryAr)}</video:description>
    <video:player_loc>https://www.youtube.com/embed/${escXml(v.youtubeId)}</video:player_loc>
    <video:duration>${sec}</video:duration>
    <video:publication_date>${escXml(v.uploadDate)}</video:publication_date>
    <video:family_friendly>yes</video:family_friendly>
  </video:video>
</url>`)
  }
  return blocks
}

function updateSitemap() {
  let xml = fs.readFileSync(SITEMAP, 'utf8')
  // Drop previously generated watch entries (idempotent regeneration).
  xml = xml.replace(/[ \t]*<url>\s*<loc>https:\/\/bishoynabilanis\.github\.io\/jessica\/watch\/[\s\S]*?<\/url>\n?/g, '')
  if (VIDEOS.length && !xml.includes('xmlns:video=')) {
    xml = xml.replace(
      '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"',
      '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:video="http://www.google.com/schemas/sitemap-video/1.1"',
    )
  }
  const entries = sitemapEntries().map((b) => `  ${b}\n`).join('')
  xml = xml.replace('</urlset>', `${entries}</urlset>`)
  fs.writeFileSync(SITEMAP, xml)
}

fs.mkdirSync('public/watch', { recursive: true })
for (const video of VIDEOS) validateVideo(video)
for (const [index, video] of VIDEOS.entries()) {
  const dir = path.join('public/watch', video.id)
  fs.mkdirSync(dir, { recursive: true })
  fs.writeFileSync(path.join(dir, 'index.html'), renderPage(video, index))
}
fs.writeFileSync('public/watch/index.html', renderIndex())
updateSitemap()
console.log(`generate-watch: ${VIDEOS.length} video page(s) + index, sitemap updated`)
