/**
 * Keeps the «أحدث الدروس» block on /welcome/ current.
 *
 * The landing page is hand-written, so nothing rebuilt it when a lesson video
 * went public: the newest lesson stayed two clicks deep (/watch/ -> grade ->
 * row) while the page every parent lands on never mentioned it. This script
 * rewrites only the lines between the LATEST-LESSONS markers, from the same
 * video data the /watch/ pages and the feed already use, and runs as part of
 * `npm run content` so the block follows each publish.
 *
 * Rules:
 *   - only public lessons (a youtubeId, not unavailable), newest uploadDate first
 *   - three entries, Arabic title + grade + publish day + the lesson page link
 *   - the block is replaced in place; a missing marker is an error, not a skip,
 *     so a renamed page cannot silently drop the block
 */
import fs from 'node:fs'
import { VIDEOS } from './watch-videos-data.mjs'

const PAGE = 'public/welcome/index.html'
const START = '<!-- LATEST-LESSONS:START -->'
const END = '<!-- LATEST-LESSONS:END -->'
const COUNT = 3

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

const MONTHS_AR = [
  'يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو',
  'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر',
]

const esc = (value) =>
  String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')

function dayLabel(iso) {
  // Dubai is the publishing timezone, so read the day there and not in UTC.
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) throw new Error(`generate-welcome-latest: bad uploadDate ${iso}`)
  const dubai = new Date(d.getTime() + 4 * 60 * 60 * 1000)
  return `${dubai.getUTCDate()} ${MONTHS_AR[dubai.getUTCMonth()]}`
}

const latest = VIDEOS.filter((v) => v.youtubeId && !v.unavailable)
  .slice()
  .sort((a, b) => new Date(b.uploadDate) - new Date(a.uploadDate))
  .slice(0, COUNT)

if (latest.length < COUNT) {
  throw new Error(`generate-welcome-latest: expected ${COUNT} public lessons, found ${latest.length}`)
}

const META_STYLE = 'color:#6b7280;font-size:15px'

function termOf(video) {
  // The lesson id carries the term ("p3-t2-u1-l1"); the data has no term field.
  const m = /-t([12])-/.exec(video.id)
  return m ? `ترم ${m[1]}` : ''
}

const items = latest
  .map((v) => {
    const grade = GRADE_AR[Number(v.grade)] ?? String(v.grade)
    const meta = [grade, termOf(v), dayLabel(v.uploadDate)].filter(Boolean).join(' · ')
    return `      <li><a href="../watch/${esc(v.id)}/">${esc(v.titleAr)}</a> <span style="${META_STYLE}">${esc(meta)}</span></li>`
  })
  .join('\n')

const block = `${START}
    <section class="latest" id="latest" style="margin:28px 0">
      <h2>أحدث الدروس</h2>
      <ul style="list-style:none;padding:0;display:grid;gap:10px">
${items}
      </ul>
      <p style="${META_STYLE}"><a href="../watch/">كل دروس الفيديو</a> · <a href="./feed.xml">تابع الجديد من الفيد</a></p>
    </section>
    ${END}`

const page = fs.readFileSync(PAGE, 'utf8')
const from = page.indexOf(START)
const to = page.indexOf(END)
if (from < 0 || to < 0 || to < from) {
  throw new Error(`generate-welcome-latest: ${START} / ${END} markers are missing from ${PAGE}`)
}

const next = page.slice(0, from) + block + page.slice(to + END.length)
if (next !== page) fs.writeFileSync(PAGE, next)

console.log(`generate-welcome-latest: ${latest.map((v) => v.id).join(', ')}`)
