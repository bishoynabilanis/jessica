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
  if (v.articleId !== undefined && v.articleId !== false &&
      (typeof v.articleId !== 'string' || !SAFE_ID.test(v.articleId))) {
    throw new Error(`generate-watch: invalid articleId for ${v.id}`)
  }
  if (v.durationSec !== undefined && (!Number.isInteger(v.durationSec) || v.durationSec <= 0)) {
    throw new Error(`generate-watch: invalid durationSec for ${v.id}`)
  }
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

function renderArticleLink(video, title) {
  if (video.articleId === false) return ''
  const articleId = video.articleId ?? video.id
  if (fs.existsSync(path.join('public/articles', articleId, 'index.html'))) {
    return `<p><a href="${BASE}/articles/${articleId}/">اقرا الشرح مكتوب: ${escText(title)}</a></p>`
  }
  if (video.articleId !== undefined) throw new Error(`generate-watch: missing explicit article ${articleId}`)
  return ''
}

// The Watch index also links each lesson's written explanation, but only
// where one exists: same presence check the lesson page uses.
function articleIndexLink(video) {
  if (video.articleId === false) return ''
  const articleId = video.articleId ?? video.id
  return fs.existsSync(path.join('public/articles', articleId, 'index.html'))
    ? ` · <a href="../articles/${articleId}/">شرح مكتوب</a>`
    : ''
}

const SEQUENTIAL_VIDEOS = VIDEOS.filter((video) => !video.standalone)
const BY_ID = new Map(VIDEOS.map((video) => [video.id, video]))
function neighbors(video) {
  // Explicit prev/next win: a standalone entry stays outside the automatic
  // chain yet can still name its curriculum neighbours without moving them.
  if (video.prev || video.next) {
    const pick = (id, field) => {
      if (!id) return undefined
      const target = BY_ID.get(id)
      if (!target) throw new Error(`generate-watch: ${video.id} ${field} points to unknown video ${id}`)
      return target
    }
    return [pick(video.prev, 'prev'), pick(video.next, 'next')]
  }
  const index = SEQUENTIAL_VIDEOS.indexOf(video)
  return index < 0 ? [] : [SEQUENTIAL_VIDEOS[index - 1], SEQUENTIAL_VIDEOS[index + 1]]
}

function renderUnavailablePage(video) {
  const [prev, next] = neighbors(video)
  const gradeAr = GRADE_AR[video.grade] ?? String(video.grade)
  const title = String(video.titleAr)
  const summary = String(video.summaryAr ?? '')
  const nav = []
  if (prev) nav.push(`<a href="../${prev.id}/">الفيديو السابق</a>`)
  if (next) nav.push(`<a href="../${next.id}/">الفيديو التالي</a>`)
  nav.push(`<a href="../#grade-${Number(video.grade)}">كل فيديوهات ${escText(gradeAr)}</a>`)
  const articleP = renderArticleLink(video, title)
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
    BREADCRUMB_JSON: breadcrumbJson(video, title),
  }, UNAVAILABLE_TEMPLATE)
}

// Breadcrumb markup for the path a reader actually takes to a lesson: the
// Watch index, then the lesson. Google's breadcrumb feature needs at least
// two items, and the last one carries no item URL.
function breadcrumbJson(video, title) {
  return JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'كل دروس الفيديو', item: `${BASE}/watch/` },
      { '@type': 'ListItem', position: 2, name: `الوحدة ${video.unit} · الجزء ${video.lesson} · ${title}` },
    ],
  }, null, 2).replace(/</g, '\\u003c')
}

function renderPage(video) {
  if (video.unavailable) return renderUnavailablePage(video)
  // A YouTube-backed entry uses its declared durationSec and never probes a
  // local file by coincidentally matching id: the grammar notebook owns
  // public/grammar/<id>.mp4 and its p3-t1-* ids are Primary 3, not Prep 3.
  // Only entries explicitly marked local (notebook-native media) may probe.
  const sec = video.durationSec ?? (video.local ? mp4DurationSec(path.join('public/grammar', `${video.id}.mp4`)) : null)
  if (video.local && !sec) throw new Error(`generate-watch: no duration for ${video.id} (mp4 missing and no durationSec)`)
  const [prev, next] = neighbors(video)
  const gradeAr = GRADE_AR[video.grade] ?? String(video.grade)
  const title = String(video.titleAr)
  const summary = String(video.summaryAr)
  // Prev/next links only where a neighbour exists (no empty href="..//").
  const nav = []
  if (prev) nav.push(`<a href="../${prev.id}/">الفيديو السابق</a>`)
  if (next) nav.push(`<a href="../${next.id}/">الفيديو التالي</a>`)
  // Every lesson returns to its own grade section on the index; the index
  // gives each grade heading a scroll margin so the header cannot clip it.
  nav.push(`<a href="../#grade-${Number(video.grade)}">كل فيديوهات ${escText(gradeAr)}</a>`)
  // When a written article exists for this same lesson id, link it: the
  // written explanation helps readers and cross-links the two sections.
  const articleP = renderArticleLink(video, title)
  return renderTemplate({
    ID: video.id,
    YOUTUBE_ID: video.youtubeId,
    BREADCRUMB_JSON: breadcrumbJson(video, title),
    GRADE_AR_TEXT: escText(gradeAr),
    GRADE_AR_ATTR: escAttr(gradeAr),
    GRADE_AR_JSON: escJson(gradeAr),
    UNIT: String(video.unit),
    LESSON: String(video.lesson),
    TITLE_AR_TEXT: escText(title),
    TITLE_AR_ATTR: escAttr(title),
    LESSON_LABEL_TEXT: escText(video.label ?? 'شرح قواعد إنجليزي'),
    NAME_JSON: escJson(`${video.label ?? 'شرح قواعد إنجليزي'} | ${gradeAr} | الوحدة ${video.unit} | ${title}`),
    DESCRIPTION_JSON: escJson(summary),
    SUMMARY_FULL_TEXT: escText(summary),
    SUMMARY_SHORT_ATTR: escAttr(shortSummary(summary)),
    UPLOAD_DATE_ISO_WITH_TZ: video.uploadDate,
    DURATION_JSON_LINE: sec ? `  "duration": ${escJson(isoDuration(sec))},\n` : '',
    NAV_LINKS: nav.join(' | '),
    ARTICLE_P: articleP,
    SHARE_URL: `https://wa.me/?text=${encodeURIComponent(`${title} ${BASE}/watch/${video.id}/`)}`,
  })
}

function renderIndex() {
  const groups = new Map()
  for (const v of VIDEOS) {
    const label = GRADE_AR[v.grade] ?? String(v.grade)
    if (!groups.has(label)) groups.set(label, [])
    groups.get(label).push(v)
  }
  // Order the grade sections without changing lesson order inside them.
  const orderedGrades = [...groups.entries()].sort(([, a], [, b]) => a[0].grade - b[0].grade)
  const gradeId = (items) => `grade-${Number(items[0].grade)}`
  // Scroll margin for every grade heading, applied only while it is the target.
  const gradeTargetCss = `${orderedGrades.map(([, items]) => `#${gradeId(items)}:target`).join(',')}{scroll-margin-block-start:.5rem}`
  const gradeLinks = orderedGrades
    .map(([label, items]) => `      <li><a href="#${gradeId(items)}">${escText(label)}</a></li>`)
    .join('\n')
  const gradeNav = orderedGrades.length ? `
  <nav class="grade-jump" aria-label="اختار الصف">
    <strong>اختار الصف</strong>
    <ul>
${gradeLinks}
    </ul>
  </nav>` : ''
  const sections = orderedGrades
    .map(
      ([label, items]) => `  <section>
    <h2 id="${gradeId(items)}" tabindex="-1">${label}</h2>
    <ul>
${items.map((v) => `      <li><a href="./${v.id}/">الوحدة ${v.unit} · الجزء ${v.lesson} · ${escText(v.titleAr)}</a>${articleIndexLink(v)}${v.unavailable ? ' (الفيديو غير متاح)' : ''}</li>`).join('\n')}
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
<meta name="robots" content="index,follow,max-image-preview:large" />
<title>كل دروس الفيديو - Jessica</title>
<meta name="description" content="كل دروس شرح قواعد الإنجليزي بالفيديو حسب منهج وزارة التربية والتعليم المصرية - Jessica" />
<link rel="canonical" href="${BASE}/watch/" />
<link rel="alternate" type="application/rss+xml" title="Jessica — أحدث الدروس والمقالات" href="${BASE}/welcome/feed.xml">
<meta property="og:type" content="website" />
<meta property="og:title" content="كل دروس الفيديو - Jessica" />
<meta property="og:description" content="كل دروس شرح قواعد الإنجليزي بالفيديو حسب منهج وزارة التربية والتعليم المصرية - Jessica" />
<meta property="og:url" content="${BASE}/watch/" />
<meta property="og:image" content="${BASE}/og.jpg" />
<meta name="twitter:card" content="summary_large_image" />
<style>
${gradeTargetCss}
.grade-jump ul{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:.25rem;list-style:none;margin:.25rem 0 1rem;padding:0;max-inline-size:34rem}
.grade-jump a{display:grid;place-items:center;text-align:center;box-sizing:border-box;min-block-size:2rem;padding:.25rem;border:1px solid #bbb;border-radius:.35rem}
.skip{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
.skip:focus{position:static;width:auto;height:auto;overflow:visible;clip-path:none;display:inline-block;margin:8px 0;padding:10px 18px;background:#0b7d6e;color:#fff;border-radius:0 0 12px 12px}
</style>
</head>
<body>
<a class="skip" href="#main">تخطَّ إلى المحتوى</a>
<main id="main" tabindex="-1">
  <h1>كل دروس الفيديو</h1>${gradeNav}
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
    <video:title>${escXml(v.label ?? 'شرح قواعد إنجليزي')} | ${escXml(GRADE_AR[v.grade] ?? v.grade)} | الوحدة ${v.unit} | ${escXml(v.titleAr)}</video:title>
    <video:description>${escXml(v.summaryAr)}</video:description>
    <video:player_loc>https://www.youtube.com/embed/${escXml(v.youtubeId)}</video:player_loc>
${sec ? `    <video:duration>${sec}</video:duration>\n` : ''}    <video:publication_date>${escXml(v.uploadDate)}</video:publication_date>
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
const usedIds = new Set()
for (const video of VIDEOS) {
  validateVideo(video)
  if (usedIds.has(video.id)) throw new Error(`generate-watch: duplicate watch slug ${video.id}`)
  usedIds.add(video.id)
}
for (const video of VIDEOS) {
  const dir = path.join('public/watch', video.id)
  fs.mkdirSync(dir, { recursive: true })
  fs.writeFileSync(path.join(dir, 'index.html'), renderPage(video))
}
fs.writeFileSync('public/watch/index.html', renderIndex())
updateSitemap()
console.log(`generate-watch: ${VIDEOS.length} video page(s) + index, sitemap updated`)
