/**
 * Keeps the «أحدث الدروس» / «Latest lessons» block current on the two landing
 * pages.
 *
 * The landing pages are hand-written, so nothing rebuilt them when a lesson
 * video went public: the newest lesson stayed two clicks deep (/watch/ ->
 * grade -> row) while the page every parent lands on never mentioned it. This
 * script rewrites only the lines between the LATEST-LESSONS markers on each
 * page, from the same video data the /watch/ pages and the feed already use,
 * and runs as part of `npm run content` so the block follows each publish.
 *
 * Rules:
 *   - only public lessons (a youtubeId, not unavailable), newest uploadDate first
 *   - three entries, lesson name + grade + publish day + the lesson page link
 *   - the Arabic page uses titleAr; the English page needs an English name, so
 *     it takes topic_en from the lesson's article data and skips lessons that
 *     have none rather than printing an Arabic title on an English page
 *   - a missing marker is an error, not a skip, so a renamed page cannot
 *     silently drop the block
 */
import fs from 'node:fs'
import path from 'node:path'
import { VIDEOS } from './watch-videos-data.mjs'

const START = '<!-- LATEST-LESSONS:START -->'
const END = '<!-- LATEST-LESSONS:END -->'
const COUNT = 3
const META_STYLE = 'color:#6b7280;font-size:15px'

const GRADE_AR = {
  1: 'أولى ابتدائي',
  2: 'تانية ابتدائي',
  3: 'تالتة ابتدائي',
  4: 'رابعة ابتدائي',
  5: 'خامسة ابتدائي',
  6: 'سادسة ابتدائي',
  7: 'أولى إعدادي',
  8: 'تانية إعدادي',
  9: 'تالتة إعدادي',
}
const GRADE_EN = {
  1: 'Primary 1',
  2: 'Primary 2',
  3: 'Primary 3',
  4: 'Primary 4',
  5: 'Primary 5',
  6: 'Primary 6',
  7: 'Prep 1',
  8: 'Prep 2',
  9: 'Prep 3',
}

const MONTHS_AR = [
  'يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو',
  'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر',
]
const MONTHS_EN = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
]

const esc = (value) =>
  String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')

function dayLabel(iso, months) {
  // Dubai is the publishing timezone, so read the day there and not in UTC.
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) throw new Error(`generate-welcome-latest: bad uploadDate ${iso}`)
  const dubai = new Date(d.getTime() + 4 * 60 * 60 * 1000)
  return `${dubai.getUTCDate()} ${months[dubai.getUTCMonth()]}`
}

// The lesson's English name lives on its article, and the article is found the
// same way the watch pages find it: explicit articleId, then grade/unit/lesson,
// then the id itself when no data file claims it.
const ARTICLE_GRADE = { 'خامسة ابتدائي': 5, 'أولى إعدادي': 7, 'تانية إعدادي': 8, 'تالتة إعدادي': 9 }
const ARTICLE_DIR = 'scripts/articles/data'
const TOPIC_EN = (() => {
  const bySlug = new Map()
  const byLesson = new Map()
  let files = []
  try {
    files = fs.readdirSync(ARTICLE_DIR).filter((f) => f.endsWith('.json'))
  } catch {
    return { bySlug, byLesson }
  }
  for (const file of files) {
    try {
      const d = JSON.parse(fs.readFileSync(path.join(ARTICLE_DIR, file), 'utf8'))
      const slug = d.slug ?? file.replace(/\.json$/, '')
      if (d.topic_en) bySlug.set(slug, d.topic_en)
      const grade = ARTICLE_GRADE[d.grade]
      if (grade && d.unit && d.lesson) byLesson.set(`${grade}:${Number(d.unit)}:${Number(d.lesson)}`, slug)
    } catch {}
  }
  return { bySlug, byLesson }
})()

function topicEn(video) {
  if (video.articleId === false) return ''
  const slug =
    video.articleId ??
    TOPIC_EN.byLesson.get(`${Number(video.grade)}:${Number(video.unit)}:${Number(video.lesson)}`) ??
    (fs.existsSync(path.join(ARTICLE_DIR, `${video.id}.json`)) ? '' : video.id)
  return slug ? (TOPIC_EN.bySlug.get(slug) ?? '') : ''
}

function termOf(video) {
  // The lesson id carries the term ("p3-t2-u1-l1"); the data has no term field.
  const m = /-t([12])-/.exec(video.id)
  return m ? m[1] : ''
}

const public_ = VIDEOS.filter((v) => v.youtubeId && !v.unavailable)
  .slice()
  .sort((a, b) => new Date(b.uploadDate) - new Date(a.uploadDate))

const latestAr = public_.slice(0, COUNT)
if (latestAr.length < COUNT) {
  throw new Error(`generate-welcome-latest: expected ${COUNT} public lessons, found ${latestAr.length}`)
}

const latestEn = []
for (const v of public_) {
  const name = topicEn(v)
  if (!name) continue
  latestEn.push({ video: v, name })
  if (latestEn.length === COUNT) break
}
if (latestEn.length < COUNT) {
  throw new Error(`generate-welcome-latest: only ${latestEn.length} public lessons carry an English name`)
}

function block({ page, heading, items, footer }) {
  return `${START}
    <section class="latest" id="latest" style="margin:28px 0">
      <h2>${heading}</h2>
      <ul style="list-style:none;padding:0;display:grid;gap:10px">
${items.join('\n')}
      </ul>
      <p style="${META_STYLE}">${footer}</p>
    </section>
    ${END}`
}

const arBlock = block({
  heading: 'أحدث الدروس',
  items: latestAr.map((v) => {
    const meta = [GRADE_AR[Number(v.grade)] ?? String(v.grade), termOf(v) ? `ترم ${termOf(v)}` : '', dayLabel(v.uploadDate, MONTHS_AR)]
      .filter(Boolean)
      .join(' · ')
    return `      <li><a href="../watch/${esc(v.id)}/">${esc(v.titleAr)}</a> <span style="${META_STYLE}">${esc(meta)}</span></li>`
  }),
  footer: '<a href="../watch/">كل دروس الفيديو</a> · <a href="./feed.xml">تابع الجديد من الفيد</a>',
})

const enBlock = block({
  heading: 'Latest lessons',
  items: latestEn.map(({ video, name }) => {
    const meta = [GRADE_EN[Number(video.grade)] ?? String(video.grade), termOf(video) ? `Term ${termOf(video)}` : '', dayLabel(video.uploadDate, MONTHS_EN)]
      .filter(Boolean)
      .join(' · ')
    return `      <li><a href="../../watch/${esc(video.id)}/">${esc(name)}</a> <span style="${META_STYLE}">${esc(meta)}</span></li>`
  }),
  footer: '<a href="../../watch/">All video lessons</a> · <a href="../feed.xml">Follow the new lessons</a>',
})

function apply(page, html) {
  const text = fs.readFileSync(page, 'utf8')
  const from = text.indexOf(START)
  const to = text.indexOf(END)
  if (from < 0 || to < 0 || to < from) {
    throw new Error(`generate-welcome-latest: ${START} / ${END} markers are missing from ${page}`)
  }
  const next = text.slice(0, from) + html + text.slice(to + END.length)
  if (next !== text) fs.writeFileSync(page, next)
}

apply('public/welcome/index.html', arBlock)
apply('public/welcome/en/index.html', enBlock)

console.log(
  `generate-welcome-latest: ar ${latestAr.map((v) => v.id).join(', ')} | en ${latestEn.map((x) => x.video.id).join(', ')}`,
)
