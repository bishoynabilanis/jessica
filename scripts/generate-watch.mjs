import fs from 'node:fs'
import { urlsetDocument, writeSitemapIndex } from './sitemap-files.mjs'
import { unitLabel, lessonTitle, displayTitle, pageTitle, ogTitle, subjectName } from './watch-labels.mjs'
import { playlistLink } from './watch-playlists.mjs'
import { subjectLink as subjectLinkFor, subjectDestination, SUBJECT_AR } from './subject-links.mjs'
import path from 'node:path'
import { VIDEOS, REDIRECTS } from './watch-videos-data.mjs'
import { PREP1_LEAVING } from './watch-grammar-data.mjs'
import { durationBadge } from './watch-duration-label.mjs'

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

// Subject pages live at /welcome/grades/<grade-slug>/<subject>/ — link back to
// them so a video page is never a dead end. subjectLink() returns null unless
// the entry names a supported subject and that page exists for its grade; a
// missing or unsupported subject emits no link at all.
function subjectLink(video) {
  return subjectLinkFor(video, { base: BASE, gradeAr: GRADE_AR[Number(video.grade)] ?? '' })
}

const BASE = 'https://bishoynabilanis.github.io/jessica'
const TEMPLATE = fs.readFileSync('scripts/watch-template.html', 'utf8')
const UNAVAILABLE_TEMPLATE = fs.readFileSync('scripts/watch-unavailable-template.html', 'utf8')
const SITEMAP = 'public/sitemap-watch.xml'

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
// A parenthetical Latin label inside an Arabic title («تأمل الوحدة الثالثة
// (Self-Reflection)») is a bidi island: on a narrow screen the browser can break
// it across two lines and leave its brackets on the wrong sides, so the label
// reads with reversed punctuation. Isolating it left-to-right and keeping it on
// one line fixes the label and leaves the Arabic around it untouched. Only ASCII
// parentheticals are wrapped, and only in the page's own <h1>: the same string
// feeds <title>, where markup would be literal text and would break any reader
// that parses it.
const withEnLabel = (html) =>
  html.replace(/\(([A-Za-z][A-Za-z0-9 &'’.,\/-]*)\)/g, (m, inner) =>
    `<span dir="ltr" style="unicode-bidi:isolate;white-space:nowrap">(${inner})</span>`)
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
  // Cut on a sentence end, but only inside a bounded band: the last sentence end
  // between 120 and 175 characters. With no sentence end there, take the first
  // one after 155 up to 200. Anything else keeps the old word-boundary cut. The
  // band is what stops one page's tidy ending from stretching every description
  // on the site.
  const ends = []
  for (const m of flat.matchAll(/[.؟!](?= |$)/g)) ends.push(m.index + 1)
  const inBand = ends.filter((i) => i >= 120 && i <= 175).pop()
  if (inBand) return flat.slice(0, inBand)
  const afterBand = ends.find((i) => i > 155 && i <= 200)
  if (afterBand) return flat.slice(0, afterBand)
  const window = flat.slice(0, max)
  return `${window.slice(0, window.lastIndexOf(' '))}…`
}

function renderTemplate(map, template = TEMPLATE) {
  return template.replace(/\{\{[^}]*\}\}/g, (token) => {
    const key = token.slice(2, -2)
    if (key in map) return map[key]
    throw new Error(`generate-watch: no value for ${token}`)
  })
}

// The written explanation for a lesson is found by its numbers, never by
// copying the slug: the article layer names Prep 2 "p2-*", while the watch
// layer uses that same prefix for Primary 2, so a copy would land on another
// grade's lesson.
const ARTICLE_GRADE = { 'رابعة ابتدائي': 4, 'خامسة ابتدائي': 5, 'أولى إعدادي': 7, 'تانية إعدادي': 8, 'تالتة إعدادي': 9 }
const ARTICLE_BY_LESSON = (() => {
  const map = new Map()
  let files = []
  try {
    files = fs.readdirSync('scripts/articles/data').filter((f) => f.endsWith('.json'))
  } catch {
    return map
  }
  for (const file of files) {
    try {
      const d = JSON.parse(fs.readFileSync(path.join('scripts/articles/data', file), 'utf8'))
      const grade = ARTICLE_GRADE[d.grade]
      if (!grade || !d.unit || !d.lesson) continue
      map.set(`${grade}:${Number(d.unit)}:${Number(d.lesson)}`, d.slug ?? file.replace(/\.json$/, ''))
    } catch {}
  }
  return map
})()

function articleIdFor(video) {
  if (video.articleId === false) return null
  if (video.articleId !== undefined) return video.articleId
  const byNumbers = ARTICLE_BY_LESSON.get(`${Number(video.grade)}:${Number(video.unit)}:${Number(video.lesson)}`)
  if (byNumbers) return byNumbers
  // Primary 1 articles come from build_p1.py and keep no data file: there the
  // lesson and its article share one slug. Everywhere else a same-slug article
  // is only trusted when it has no data file either - otherwise p2-* (Primary 2
  // here) would link to the Prep 2 article that carries the same slug.
  return fs.existsSync(path.join('scripts/articles/data', `${video.id}.json`)) ? null : video.id
}

// The grade's 60-second quiz, linked only when that quiz page was actually built.
const QUIZ_SLUG = {
  1: 'primary-1', 2: 'primary-2', 3: 'primary-3', 4: 'primary-4', 5: 'primary-5', 6: 'primary-6',
  7: 'prep-1', 8: 'prep-2', 9: 'prep-3',
}
function renderQuizLink(video) {
  const slug = QUIZ_SLUG[Number(video.grade)]
  if (!slug) return ''
  if (!fs.existsSync(path.join('public/welcome/quiz', slug, 'index.html'))) return ''
  return `<p class="quiz-link"><a href="../../welcome/quiz/${slug}/">جرّب اختبار رياضيات ${escText(GRADE_AR[Number(video.grade)] ?? '')} في ٦٠ ثانية</a></p>`
}

function renderArticleLink(video, title) {
  const articleId = articleIdFor(video)
  if (!articleId) return ''
  if (fs.existsSync(path.join('public/articles', articleId, 'index.html'))) {
    return `<p><a href="${BASE}/articles/${articleId}/">اقرا الشرح مكتوب: ${escText(title)}</a></p>`
  }
  if (video.articleId !== undefined) throw new Error(`generate-watch: missing explicit article ${articleId}`)
  return ''
}

// The Watch index also links each lesson's written explanation, but only
// where one exists: same presence check the lesson page uses.
function articleIndexLink(video) {
  const articleId = articleIdFor(video)
  if (!articleId) return ''
  return fs.existsSync(path.join('public/articles', articleId, 'index.html'))
    ? ` · <a href="../articles/${articleId}/">شرح مكتوب</a>`
    : ''
}


// A languages-track lesson is published twice, so the two pages of the same
// lesson should reach each other on the site as well: prev/next steps over
// lessons, and the summary's only link between the two cuts leaves the site for
// YouTube. The link appears only when the sibling page really exists — its own
// entry in this same data and a lesson that is not held as unavailable — so a
// lesson published once renders no line at all.
function siblingLanguageLink(video) {
  if (!Number.isInteger(video.unit) || !Number.isInteger(video.lesson)) return ''
  const langOf = (v) => (/-en$/.test(v.id) ? 'en' : 'ar')
  const mine = langOf(video)
  const siblings = VIDEOS.filter((v) =>
    v !== video &&
    !v.unavailable &&
    Number(v.grade) === Number(video.grade) &&
    String(v.subject) === String(video.subject) &&
    v.unit === video.unit &&
    v.lesson === video.lesson &&
    langOf(v) !== mine)
  if (!siblings.length) return ''
  // The Arabic cut can be a legacy row with no language suffix: prefer it, the
  // same page prev/next steps onto, so one page per language gets the link.
  const sibling = siblings.find((v) => !/-en$|-ar$/.test(v.id)) || siblings[0]
  const label = mine === 'en' ? 'شوف نفس الدرس بالعربي' : 'شوف نفس الدرس بالإنجليزي'
  return `<p class="sibling-lang"><a href="../${escAttr(sibling.id)}/">${escText(label)}</a></p>`
}

// The term-review articles link out to every lesson in their grade, and nothing
// linked back: a pupil who landed on one lesson from search or YouTube could not
// find the review page. The line names the page by its own title and claims
// nothing about covering the whole term. These are the review pages that exist
// (scripts/articles/review_t1.json), keyed by grade; English only, because the
// review articles are English.
const REVIEW_T1 = { 1: 'review-t1-primary-1', 7: 'review-t1-prep-1', 8: 'review-t1-prep-2', 9: 'review-t1-prep-3' }

function termReviewLink(video) {
  if (String(video.subject) !== 'english') return ''
  const slug = REVIEW_T1[Number(video.grade)]
  if (!slug) return ''
  const gradeAr = GRADE_AR[Number(video.grade)] ?? ''
  // Starts with its own line break so a page without a review keeps its bytes.
  return `\n  <p class="term-review"><a href="${BASE}/articles/${slug}/">مراجعة إنجليزي الصف ${escText(gradeAr)} للترم الأول</a></p>`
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
      // An explicit neighbour that has no video to watch is not a neighbour a
      // reader can use: fall through to the automatic chain for that side.
      return target.unavailable ? undefined : target
    }
    const prev = pick(video.prev, 'prev')
    const next = pick(video.next, 'next')
    if (prev || next) return [prev, next]
  }
  // A languages-track lesson has two entries (Arabic and English cut) sitting
  // next to each other. Prev/next walks lessons, not versions: the link between
  // the two cuts lives in each page's summary, so stepping onto the sibling cut
  // would trap a reader on the same lesson. Only rows that both carry a real
  // unit and lesson can be siblings — several entries have neither.
  // A numbered lesson is what makes two rows versions of each other. A row with
  // lesson 0 (a unit-closing review, a self-reflection) is its own page, and two
  // such rows in the same unit are two pages, not two cuts of one — the same rule
  // canonical() applies below.
  const numbered = (v) => Number.isInteger(v.lesson) && v.lesson >= 1
  const sibling = (a, b) =>
    a && b && numbered(a) && numbered(b) && Number.isInteger(a.unit) &&
    a.grade === b.grade && a.subject === b.subject && a.unit === b.unit && a.lesson === b.lesson
  // Learning order, not the order the rows happen to sit in the file. A unit-closing
  // page (the assessment, the self-reflection) is the last thing a pupil meets in
  // that unit, so it belongs after the unit's numbered lessons, not before them:
  // from a self-reflection the next step is the next unit, not lesson 1 again.
  // Only consecutive rows of one grade, subject and unit move; every other row
  // keeps the file's order.
  const navOrder = () => {
    const out = []
    let run = []
    const key = (v) => `${v.grade}|${v.subject}|${v.unit}`
    const numbered = (v) => Number.isInteger(v.lesson) && v.lesson >= 1
    // A unit opener is the first thing a pupil meets in that unit, so it leads
    // its unit's run even though it carries no lesson number. Without the flag
    // the unnumbered rows trail the run, which is right for the assessment and
    // the self-reflection and wrong for an opener.
    const flush = () => {
      const first = run.filter((v) => v.navFirst)
      const rest = run.filter((v) => !v.navFirst)
      out.push(...first, ...rest.filter(numbered), ...rest.filter((v) => !numbered(v)))
      run = []
    }
    for (const v of SEQUENTIAL_VIDEOS) {
      if (run.length && key(run[0]) !== key(v)) flush()
      run.push(v)
    }
    flush()
    return out
  }
  const nav = navOrder()
  const index = nav.indexOf(video)
  if (index < 0) return []
  // The neighbour lesson can itself have two cuts; step onto one page per lesson,
  // the same one every time: the legacy row if it has no language suffix,
  // otherwise the Arabic cut.
  const canonical = (v) => {
    // A row with no numbered lesson (a unit-closing review, an extra-skills
    // video) is its own page: it cannot be a language cut of another row, so
    // two such rows in the same unit must not be collapsed into one step.
    if (!Number.isInteger(v.lesson) || v.lesson < 1) return v
    // Only a cut that can actually play is a destination: the availability flag
    // here is the same one the page itself reads to show its pre-publish notice.
    const group = SEQUENTIAL_VIDEOS.filter((x) => sibling(x, v) && !x.unavailable)
    return group.find((x) => !/-en$|-ar$/.test(x.id)) || group.find((x) => /-ar$/.test(x.id)) || group[0]
  }
  const step = (dir) => {
    for (let i = index + dir; i >= 0 && i < nav.length; i += dir) {
      const candidate = nav[i]
      if (sibling(candidate, video)) continue
      // A lesson still waiting for its video keeps its page, but it is not a
      // next step: step over it and land on the next lesson that plays.
      if (candidate.unavailable) continue
      // Stay inside the lesson's own grade and subject: stepping over a held
      // block must not drop the reader into another grade's lesson. When the
      // grade has no live lesson left on that side, the page keeps its grade
      // link and shows no step at all.
      if (Number(candidate.grade) !== Number(video.grade)) return undefined
      if (String(candidate.subject) !== String(video.subject)) return undefined
      const target = canonical(candidate)
      if (!target) continue
      return target
    }
    return undefined
  }
  return [step(-1), step(1)]
}

/* The date a lesson went up, in the same words and digits the article pages use
   («١٨ ديسمبر ٢٠٢٦»). The value is the video's own uploadDate, read in its own
   timezone: no page invents a date it does not have (idea 256). */
const AR_MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر']
const AR_DIGITS = '٠١٢٣٤٥٦٧٨٩'
function arabicDate(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || ''))
  if (!m) return ''
  const digit = (s) => String(s).replace(/[0-9]/g, (d) => AR_DIGITS[Number(d)])
  return `${digit(Number(m[3]))} ${AR_MONTHS[Number(m[2]) - 1]} ${digit(m[1])}`
}
function publishedTime(video) {
  const iso = video && video.uploadDate
  const label = arabicDate(iso)
  if (!iso || !label) return ''
  // Styled inline rather than by a page rule: a new line in the stylesheet would
  // change every page's content fingerprint and move the sitemap lastmod (idea 256).
  return `<p class="pubdate" style="color:#6b7280;font-size:15px;margin:6px 0 14px"><time datetime="${escAttr(iso)}">${label}</time></p>`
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
  const quizP = renderQuizLink(video)
  return renderTemplate({
    ID: video.id,
    GRADE_AR_TEXT: escText(gradeAr),
    GRADE_AR_ATTR: escAttr(gradeAr),
    UNIT: String(video.unit),
    UNIT_LABEL: escText(unitLabel(video)),
    TITLE_AR_TEXT: escText(lessonTitle(video)),
    H1_TEXT: escText(pageTitle(video, gradeAr)),
    H1_HTML: withEnLabel(escText(pageTitle(video, gradeAr))),
    OG_TITLE: escAttr(ogTitle(video, gradeAr)),
    TITLE_AR_ATTR: escAttr(lessonTitle(video)),
    SUMMARY_FULL_TEXT: escText(summary),
    SUMMARY_SHORT_ATTR: escAttr(shortSummary(summary)),
    NAV_LINKS: nav.join(' | '),
    ARTICLE_P: articleP + quizP,
    LEARN_HUB_P: learnHubLink(video),
    // The one surface with no path to the subject page: with no video to watch,
    // the book for the same subject and grade is the next useful step.
    PLAYLIST_P: '',
    SUBJECT_LINK: (() => {
      const link = subjectLink(video)
      return link ? `<p class="subject-book"><a href="${escAttr(link.url)}">${escText(link.label)}</a></p>` : ''
    })(),
    SIBLING_P: '',
    PUBLISHED_TIME: publishedTime(video),
    BREADCRUMB_JSON: breadcrumbJson(video, title),
  }, UNAVAILABLE_TEMPLATE)
}

// The grade's /learn/ hub is the full ordered lesson list for one grade and
// term. Two grades have a collection of their own; every other English grade
// still has /learn/ itself, which lists the guides by grade and term, so the
// lesson links that instead of nothing: 141 of the 198 lesson pages used to
// carry no route to /learn/ at all.
const LEARN_HUB = { 5: 'prim5-english-t1', 9: 'prep3-english-t1' }

function learnHubLink(video) {
  // The watch data carries no term field: every hub that exists today is Term 1,
  // and the hub map is keyed by grade only, so no term check is needed here.
  if (video.subject !== 'english') return ''
  const hub = LEARN_HUB[Number(video.grade)]
  if (hub) return `<p class="learn-hub"><a href="../../learn/${hub}/">شوف كل دروس الصف بالترتيب</a></p>`
  return '<p class="learn-hub"><a href="../../learn/">شوف الشروحات مرتّبة بالصف والترم</a></p>'
}

// Breadcrumb markup for the path a reader actually takes to a lesson: the
// Watch index, then the lesson. Google's breadcrumb feature needs at least
// two items, and the last one carries no item URL.
// Chapter-summary entries carry lesson 0: there is no "الجزء 0" to show.
function partPhrase(video) {
  return Number(video.lesson) > 0 ? ` · الدرس ${video.lesson}` : ''
}


function breadcrumbJson(video, title) {
  return JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'كل دروس الفيديو', item: `${BASE}/watch/` },
      { '@type': 'ListItem', position: 2, name: `${unitLabel(video)}${partPhrase(video)}${lessonTitle(video) ? ` · ${lessonTitle(video)}` : ''}` },
    ],
  }, null, 2).replace(/</g, '\\u003c')
}

function renderPage(video) {
  if (video.unavailable) return renderUnavailablePage(video)
  // A YouTube-backed entry uses its declared durationSec and never probes a
  // local file by coincidentally matching id: the grammar notebook owns
  // public/grammar/<id>.mp4 and its p3-t1-* ids are Primary 3, not Prep 3.
  // Only entries explicitly marked local (notebook-native media) may probe.
  // A YouTube-backed entry takes its duration from its own declared durationSec,
  // never from public/grammar/<id>.mp4: the grammar notebook owns those files and
  // its p3-t1-* ids are a different product, so a same-id file lent a lesson the
  // wrong length. Only notebook-native entries (local, no youtubeId) probe.
  const sec =
    video.durationSec ??
    (video.local && !video.youtubeId ? mp4DurationSec(path.join('public/grammar', `${video.id}.mp4`)) : null)
  if (video.local && !video.youtubeId && !sec)
    throw new Error(`generate-watch: no duration for ${video.id} (mp4 missing and no durationSec)`)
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
  const quizP = renderQuizLink(video)
  // A long lesson can carry its own chapter list in the video description. The
  // block is emitted only when the data carries that list, so a page is never
  // built on a chapter list we cannot point at; the link falls back to YouTube's
  // own timestamp URL when the embedded player cannot be re-pointed.
  const chaptersHtml = (() => {
    if (!Array.isArray(video.chapters) || !video.chapters.length) return ''
    const items = video.chapters.map((line) => {
      const m = String(line).match(/^(\d{1,2}):(\d{2})\s+(.*)$/)
      if (!m) throw new Error(`generate-watch: bad chapter line for ${video.id}: ${line}`)
      const sec = Number(m[1]) * 60 + Number(m[2])
      const label = `${m[1]}:${m[2]} — ${escText(m[3])}`
      return `      <li><a href="https://www.youtube.com/watch?v=${video.youtubeId}&t=${sec}" data-chapter="${sec}">${label}</a></li>`
    }).join('\n')
    return `<section class="chapters"><style>
.chapters{margin:18px 0}
.chapters h2{font-size:1.05rem;margin:0 0 8px}
.chapters ol{margin:0;padding-inline-start:1.1rem;columns:2;column-gap:22px}
.chapters li{margin:0 0 6px;break-inside:avoid;font-size:.95rem}
.chapters a{text-decoration:none}
@media (max-width:520px){.chapters ol{columns:1}}
</style><h2>افتح على الجزء اللي عايزه</h2><ol>
${items}
  </ol></section>
  <script>
(function () {
  var player = document.querySelector('main iframe')
  if (!player) return
  var base = 'https://www.youtube-nocookie.com/embed/${video.youtubeId}'
  document.querySelectorAll('a[data-chapter]').forEach(function (a) {
  a.addEventListener('click', function (e) {
    e.preventDefault()
    player.src = base + '?start=' + a.getAttribute('data-chapter') + '&autoplay=1'
    player.scrollIntoView({ block: 'center' })
  })
  })
})()
  </script>`
  })()
  // The unit a lesson belongs to is the natural next step after it. The page
  // already steps one lesson forward or back, but a pupil who finishes a lesson
  // should see the rest of the unit without falling back to the grade index.
  // Built from the same data, published entries only, one line per lesson, and
  // silent for a unit that holds only this lesson.
  const unitMoreHtml = (() => {
    const grade = Number(video.grade)
    const unit = Number(video.unit)
    if (!Number.isInteger(grade) || !Number.isInteger(unit)) return ''
    const subject = String(video.subject ?? '')
    // A languages-track lesson is published in two cuts, and an id with no
    // suffix is the Arabic cut: it must not count as a third, cut-less version.
    const cut = (v) => {
      const m = String(v.id).match(/-(en|ar)$/)
      return m ? m[1] : 'ar'
    }
    const siblings = VIDEOS.filter((v) => v.youtubeId && !v.unavailable && v.id !== video.id &&
      Number(v.grade) === grade && Number(v.unit) === unit && String(v.subject ?? '') === subject)
    if (!siblings.length) return ''
    // One line per lesson: a numbered lesson dedupes by its number, keeping the
    // cut of the page the reader is on, and a lesson-0 row (a unit review, a
    // self-reflection) keeps its own line. The page's own key goes in first so
    // the reader's lesson can never reappear as its other cut.
    const keyOf = (v) => (Number.isInteger(v.lesson) && v.lesson > 0 ? `n${v.lesson}` : `id${v.id}`)
    const byKey = new Map([[keyOf(video), video]])
    for (const v of siblings) {
      const held = byKey.get(keyOf(v))
      if (!held || held.id === video.id || (cut(v) === cut(video) && cut(held) !== cut(video))) byKey.set(keyOf(v), v)
    }
    byKey.delete(keyOf(video))
    const list = [...byKey.values()].sort((a, b) => {
      const la = Number.isInteger(a.lesson) && a.lesson > 0 ? a.lesson : 99
      const lb = Number.isInteger(b.lesson) && b.lesson > 0 ? b.lesson : 99
      return la - lb || String(a.id).localeCompare(String(b.id))
    })
    if (!list.length) return ''
    const items = list.map((v) => {
      const lessonNo = Number.isInteger(v.lesson) && v.lesson > 0 ? `الدرس ${v.lesson} · ` : ''
      return `      <li><a href="../${escAttr(v.id)}/">${escText(lessonNo + displayTitle(v))}</a></li>`
    }).join('\n')
    return `<section class="unitmore"><style>
.unitmore{margin:18px 0}
.unitmore h2{font-size:1.05rem;margin:0 0 8px}
.unitmore ol{margin:0;padding-inline-start:1.1rem}
.unitmore li{margin:0 0 6px;font-size:.95rem}
.unitmore a{text-decoration:none}
</style><h2>باقي دروس ${escText(unitLabel(video))}</h2><ol>
${items}
  </ol></section>`
  })()
  return renderTemplate({
    ID: video.id,
    YOUTUBE_ID: video.youtubeId,
    BREADCRUMB_JSON: breadcrumbJson(video, title),
    GRADE_AR_TEXT: escText(gradeAr),
    GRADE_AR_ATTR: escAttr(gradeAr),
    GRADE_AR_JSON: escJson(gradeAr),
    UNIT: String(video.unit),
    UNIT_LABEL: escText(unitLabel(video)),
    LESSON: String(video.lesson),
    PART_PHRASE: video.lesson > 0 ? `، الدرس ${video.lesson}` : '',
    TITLE_AR_TEXT: escText(lessonTitle(video)),
    TITLE_AR_ATTR: escAttr(lessonTitle(video)),
    H1_TEXT: escText(pageTitle(video, gradeAr)),
    H1_HTML: withEnLabel(escText(pageTitle(video, gradeAr))),
    OG_TITLE: escAttr(ogTitle(video, gradeAr)),
    IFRAME_TITLE: escAttr(displayTitle(video)),
    LESSON_LABEL_TEXT: escText(video.label ?? 'شرح قواعد إنجليزي'),
    NAME_JSON: escJson(pageTitle(video, gradeAr)),
    DESCRIPTION_JSON: escJson(summary),
    SUMMARY_FULL_TEXT: escText(summary),
    SUMMARY_SHORT_ATTR: escAttr(shortSummary(summary)),
    UPLOAD_DATE_ISO_WITH_TZ: video.uploadDate,
    PUBLISHED_TIME: publishedTime(video),
    DURATION_JSON_LINE: sec ? `  "duration": ${escJson(isoDuration(sec))},\n` : '',
    NAV_LINKS: nav.join(' | '),
    ARTICLE_P: chaptersHtml + articleP + unitMoreHtml + quizP,
    LEARN_HUB_P: learnHubLink(video),
    SHARE_URL: `https://wa.me/?text=${encodeURIComponent(`${title} ${BASE}/watch/${video.id}/`)}`,
    SHARE_URL_FB: `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(`${BASE}/watch/${video.id}/`)}`,
    // A languages-track lesson is published twice and the channel keeps one
    // playlist per language, so the page links the playlist of its own cut.
    PLAYLIST_P: (() => {
      const link = playlistLink(video, GRADE_AR[Number(video.grade)] ?? '')
      return link ? `<p><a href="${escAttr(link.url)}">${escText(link.label)}</a></p>` : ''
    })(),
    SUBJECT_LINK: (() => {
      const link = subjectLink(video)
      return link ? `<p><a href="${escAttr(link.url)}">${escText(link.label)}</a></p>` : ''
    })(),
    // Same lesson, other language: the site's own page for it, when there is one.
    SIBLING_P: siblingLanguageLink(video),
    REVIEW_P: termReviewLink(video),
    // The blog line promises "the same explanation, written". A page whose lesson
    // has no written article must not carry it: an entry sets hideBlogLink for that,
    // and every other page keeps the line exactly as it was.
    BLOG_LINK: video.hideBlogLink
      ? ''
      : ' · <a href="https://jessica-edu-eg.blogspot.com/">المدونة: نفس الشرح مكتوب</a>',
  })
}

// Everything a visitor might type for one lesson: grade, unit, lesson number, Arabic title and slug.
// Free text is the lesson title plus the grade name (with the word "الصف" so "الصف الثالث" works).
// Numbers are matched against dedicated attributes instead, so "الوحدة 3" cannot hit a slug or a title digit.
function searchText(v, gradeLabel) {
  // The subject name shown on the row must also be searchable: a reader who sees
  // «علوم» types «علوم». English is the default row and adds nothing.
  return [`الصف ${gradeLabel}`, v.titleAr, v.label ?? '', subjectName(v)].filter(Boolean).join(' ')
}

// Row title: an optional compact subject label, then the lesson title, kept on
// one line so a narrow row wraps between rows and never after a separator.
function rowTitle(v) {
  const name = subjectName(v)
  const title = lessonTitle(v)
  // No subject label: the row stays exactly as it was.
  if (!name) return title ? ` · ${escText(title)}` : ''
  // The separator and the label stay one unbreakable unit and are glued to the
  // first word of the title, so a long title wraps freely without ever leaving
  // the separator or the label alone on a line.
  const lead = `<span class="subj-lead">· <span class="subj">${escText(name)}</span></span>`
  return title ? ` ${lead}\u00a0${escText(title)}` : ` ${lead}`
}

/* The static index the /watch/ search reads (idea 258). It is built here, from the
   same data the pages are built from, so a lesson can never be searchable without a
   page or have a page without being searchable. The browser downloads this file and
   filters it locally: no query is ever sent anywhere. */
function searchIndex() {
  const entries = []
  for (const v of VIDEOS) {
    const grade = Number(v.grade)
    entries.push({
      slug: v.id,
      title: String(v.titleAr),
      grade,
      grade_ar: GRADE_AR[grade] ?? String(grade),
      grade_en: `grade ${grade}`,
      unit: Number(v.unit),
      kind: v.extra ? 'extra' : 'lesson',
      href: `./${v.id}/`,
    })
  }
  for (const g of PREP1_LEAVING) {
    entries.push({
      slug: g.slug,
      title: String(g.titleAr),
      grade: 7,
      grade_ar: GRADE_AR[7],
      grade_en: 'grade 7',
      unit: Number(g.unit),
      kind: g.kind === 'grammar' ? 'grammar' : 'extra',
      href: `./grammar/${g.slug}/`,
    })
  }
  return entries
}

function renderIndex() {
  const groups = new Map()
  // An extra page is a supplementary skills video, not a book lesson. It keeps its
  // own page and sitemap entry, and it is listed here too, in its own data position:
  // leaving it out made the index disagree with the site, so a lesson with a page
  // could not be found from /watch/ (idea 257).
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
  // A book shortcut belongs to a (grade, subject) group and only exists when that
  // group has rows on this page. It is emitted once per group, not per row, and it
  // is tied to the same subject label the rows show, so a subject that is not
  // labelled (English) never gets one.
  const shortcutSubject = (v) => (subjectName(v) && subjectDestination(v.grade, v.subject) ? v.subject : null)
  const shortcutsFor = (items, label) => {
    const grade = Number(items[0].grade)
    const subjects = [...new Set(items.map(shortcutSubject).filter(Boolean))]
    if (!subjects.length) return ''
    const links = subjects
      .map((subject) => {
        const dest = subjectDestination(grade, subject)
        const bookLabel = `كتاب ${SUBJECT_AR[subject]} الصف ${GRADE_AR[grade] ?? ''}`.replace(/\s+/g, ' ').trim()
        return `      <a class="book-shortcut" data-book-subject="${escAttr(subject)}" href="../welcome/grades/${dest.slug}/${dest.subject}/">📚 ${escText(bookLabel)}</a>`
      })
      .join('\n')
    return `    <div class="book-shortcuts">
${links}
    </div>
`
  }
  // The Prep 1 English grammar series has its own page: those videos are not
  // book lessons, so they never appear as rows here.
  const grammarLinkFor = (items) =>
    Number(items[0].grade) === 7 && items.some((v) => v.subject === 'english')
      ? `    <div class="grammar-more">
      <a class="grammar-link" href="./grammar/">🎬 فيديوهات القواعد والشرح الإضافي</a>
    </div>
`
      : ''
  // The term review page is the one page a pupil opens before the exam; the
  // index is where they browse the lessons, so a grade that has one names it.
  // Same map the lesson pages already use, so the two can never disagree.
  const reviewLinkFor = (items) => {
    const grade = Number(items[0].grade)
    const slug = REVIEW_T1[grade]
    if (!slug) return ''
    const gradeAr = GRADE_AR[grade] ?? ''
    return `    <div class="review-more">
      <a class="review-link" href="../articles/${slug}/">مراجعة إنجليزي الصف ${escText(gradeAr)} للترم الأول</a>
    </div>
`
  }
  const sections = orderedGrades
    .map(
      ([label, items]) => `  <section>
    <h2 id="${gradeId(items)}" tabindex="-1">${label}</h2>
${shortcutsFor(items, label)}${grammarLinkFor(items)}${reviewLinkFor(items)}    <ul>
${items.map((v) => `      <li data-search="${escAttr(searchText(v, label))}" data-grade="${escAttr(label)}" ${shortcutSubject(v) ? `data-subject="${escAttr(shortcutSubject(v))}" ` : ''}data-unit="${v.unit ?? ''}" ${Number.isInteger(v.lesson) ? `data-part="${v.lesson}" ` : ''}data-slug="${escAttr(v.id)}">${durationBadge(v)}<a href="./${v.id}/">${unitLabel(v)}${partPhrase(v)}${withEnLabel(rowTitle(v))}</a>${articleIndexLink(v)}${v.unavailable ? ' (الفيديو غير متاح)' : ''}</li>`).join('\n')}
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
#watch-search{margin:.75rem 0 1rem;padding:.75rem 1rem;border:1px solid #bbb;border-radius:.5rem;background:#fff;max-inline-size:34rem}
#watch-search label{font-weight:700}
#watch-search input{width:100%;box-sizing:border-box;margin:.4rem 0;padding:.5rem .6rem;border:1px solid #bbb;border-radius:.4rem;font:inherit}
#watch-search-hint{margin:.2rem 0;font-size:.9rem;color:#555}
#watch-search-status{margin:.2rem 0}
#watch-search-results{padding-inline-start:1.1rem;overflow-wrap:anywhere}
.subj{display:inline-block;padding:0 .35rem;border:1px solid #bbb;border-radius:.35rem;font-size:.75em;line-height:1.5;color:#444;white-space:nowrap}
.subj-lead{white-space:nowrap}
.dur{display:inline-block;padding:0 .35rem;border:1px solid #ddd;border-radius:.35rem;font-size:.75em;line-height:1.5;color:#666;white-space:nowrap;vertical-align:.05em}
.book-shortcuts{margin:.1rem 0 .75rem}
.book-shortcuts[hidden]{display:none}
.book-shortcut{display:inline-flex;align-items:center;min-block-size:2.25rem;padding:.35rem .7rem;border:1px solid #0b7d6e;border-radius:.4rem;background:#e6f7f3;color:#0a5b50;font-weight:700;font-size:.95rem;line-height:1.35;text-decoration:none}
.book-shortcut:hover,.book-shortcut:focus-visible{background:#d3f0e9}
.book-shortcut[hidden]{display:none}
.grammar-more{margin:.1rem 0 .75rem}
.grammar-link{display:inline-flex;align-items:center;min-block-size:2.25rem;padding:.35rem .7rem;border:1px solid #6b4bb8;border-radius:.4rem;background:#efe9fb;color:#4b2f92;font-weight:700;font-size:.95rem;line-height:1.35;text-decoration:none}
.grammar-link:hover,.grammar-link:focus-visible{background:#e3d9f7}
.skip{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
.skip:focus{position:static;width:auto;height:auto;overflow:visible;clip-path:none;display:inline-block;margin:8px 0;padding:10px 18px;background:#0b7d6e;color:#fff;border-radius:0 0 12px 12px}
</style>
</head>
<body>
<a class="skip" href="#main">تخطَّ إلى المحتوى</a>
<main id="main" tabindex="-1">
  <h1>كل دروس الفيديو</h1>
  <section id="watch-search" role="search" aria-label="ابحث في الفيديوهات" hidden>
    <label for="watch-query">ابحث في كل الفيديوهات (دروس وقواعد)</label>
    <input id="watch-query" type="search" dir="auto" autocomplete="off" spellcheck="false" maxlength="120" placeholder="مثال: الوحدة 3، درس 2، أو كلمة من العنوان" aria-describedby="watch-search-hint">
    <p id="watch-search-hint">ابحث بالعنوان أو الصف أو الوحدة.</p>
    <p id="watch-search-status" role="status" aria-live="polite"></p>
    <ul id="watch-search-results" hidden></ul>
  </section>
  <script src="search.js" defer></script>
${gradeNav}
${body}
  <p><a href="../">تطبيق جيسيكا</a> | <a href="https://www.youtube.com/@JessicaEduEG">قناة جيسيكا على يوتيوب</a></p>
  <p class="hub-links"><a href="../articles/">الشرح المكتوب لكل درس</a> | <a href="../learn/">الأدلة المرتبة لكل صف</a> | <a href="../welcome/quiz/">اختبارات سريعة</a></p>
</main>
<script>
(function () {
  // One search box for the whole page: this script narrows the list in place (and
  // the book shortcuts with it), search.js lists every other matching video,
  // grammar pages included, from the static index (idea 258).
  var input = document.getElementById('watch-query')
  var items = Array.prototype.slice.call(document.querySelectorAll('li[data-search]'))
  if (!input || !items.length) return

  var AR_DIGITS = { '٠': '0', '١': '1', '٢': '2', '٣': '3', '٤': '4', '٥': '5', '٦': '6', '٧': '7', '٨': '8', '٩': '9' }
  function norm(t) {
    return String(t).toLowerCase()
      .replace(/[٠-٩]/g, function (d) { return AR_DIGITS[d] })
      .replace(/[\u064B-\u0652\u0670]/g, '')
      .replace(/[أإآٱ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي')
      .replace(/[ؤ]/g, 'و').replace(/[ئ]/g, 'ي')
      .replace(/[\u200f\u200e]/g, '')
      .replace(/[^\\p{L}\\p{N}-]+/gu, ' ')
      .trim()
  }
  items.forEach(function (li) {
    li.dataset.norm = norm(li.getAttribute('data-search'))
    li.dataset.gradeNorm = norm(li.getAttribute('data-grade'))
  })
  var nav = document.querySelector('.grade-jump')

  function apply() {
    var q = norm(input.value)
    var unit = null, lesson = null, slug = null
    var rest = q
    var mUnit = rest.match(/الوحده?\\s*(\\d+)/)
    if (mUnit) { unit = Number(mUnit[1]); rest = rest.replace(mUnit[0], ' ') }
    var mLesson = rest.match(/(?:الجزء|الدرس|درس)\\s*(\\d+)/)
    if (mLesson) { lesson = Number(mLesson[1]); rest = rest.replace(mLesson[0], ' ') }
    if (/-/.test(rest)) {
      var mSlug = rest.match(/[a-z0-9]+(?:-[a-z0-9]+)+/)
      if (mSlug) { slug = mSlug[0]; rest = rest.replace(mSlug[0], ' ') }
    }
    var tokens = rest.split(' ').filter(Boolean)
    // A bare number is read as "this lesson number" so the query is never dead.
    if (unit === null && lesson === null && !slug && tokens.length === 1 && /^\\d+$/.test(tokens[0])) {
      lesson = Number(tokens[0]); tokens = []
    }
    var shown = 0
    items.forEach(function (li) {
      var ok = true
      if (unit !== null && Number(li.getAttribute('data-unit')) !== unit) ok = false
      if (lesson !== null && Number(li.getAttribute('data-part')) !== lesson) ok = false
      if (slug && li.getAttribute('data-slug').indexOf(slug) === -1) ok = false
      if (ok) {
        for (var i = 0; i < tokens.length; i++) {
          var t = tokens[i]
          if (li.dataset.norm.indexOf(t) === -1 && li.dataset.gradeNorm.indexOf(t) === -1) { ok = false; break }
        }
      }
      li.hidden = !ok
      if (ok) shown++
    })
    var searching = unit !== null || lesson !== null || slug !== null || tokens.length > 0
    Array.prototype.forEach.call(document.querySelectorAll('main section:not(#watch-search)'), function (sec) {
      var any = Array.prototype.some.call(sec.querySelectorAll('li[data-search]'), function (li) { return !li.hidden })
      sec.hidden = !any
      // A book shortcut follows its own subject's rows, never the whole section.
      Array.prototype.forEach.call(sec.querySelectorAll('.book-shortcut'), function (a) {
        var subject = a.getAttribute('data-book-subject')
        a.hidden = !Array.prototype.some.call(sec.querySelectorAll('li[data-search][data-subject]'), function (li) {
          return !li.hidden && li.getAttribute('data-subject') === subject
        })
      })
      var group = sec.querySelector('.book-shortcuts')
      if (group) group.hidden = !Array.prototype.some.call(group.querySelectorAll('.book-shortcut'), function (a) { return !a.hidden })
    })
    if (nav) nav.hidden = searching
    status.textContent = !searching ? '' : (shown === 0 ? 'مفيش درس بالكلمة دي'
      : shown === 1 ? 'درس واحد مطابق'
      : shown === 2 ? 'درسان مطابقان'
      : shown <= 10 ? shown + ' دروس مطابقة'
      : shown + ' درس مطابق')
  }
  input.addEventListener('input', apply)
  apply()
})()
</script>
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
    `<url>
  <loc>${BASE}/watch/grammar/</loc>
  <lastmod>${today}</lastmod>
</url>`,
  ]
  for (const v of VIDEOS) {
    // An unavailable lesson keeps its page and its URL in the sitemap: the page
    // still answers, still links to the rest of the grade, and still carries its
    // canonical. Only the video-specific entry is dropped, because there is no
    // public video to advertise.
    if (v.unavailable) {
      // A lesson with no video at all has no upload date to borrow: its lastmod
      // is the day the page itself last changed, declared on the row.
      const changed = v.uploadDate ?? v.pageUpdated
      if (!changed) throw new Error(`generate-watch: unavailable ${v.id} needs uploadDate or pageUpdated`)
      blocks.push(`<url>
  <loc>${BASE}/watch/${v.id}/</loc>
  <lastmod>${changed.slice(0, 10)}</lastmod>
</url>`)
      continue
    }
    // Same rule as renderPage: declared durationSec wins; only a notebook entry
    // (local, no youtubeId) may probe public/grammar/<id>.mp4.
    const sec =
      v.durationSec ??
      (v.local && !v.youtubeId ? mp4DurationSec(path.join('public/grammar', `${v.id}.mp4`)) : null)
    const date = v.uploadDate.slice(0, 10)
    blocks.push(`<url>
  <loc>${BASE}/watch/${v.id}/</loc>
  <lastmod>${date}</lastmod>
  <video:video>
    <video:thumbnail_loc>https://i.ytimg.com/vi/${escXml(v.youtubeId)}/maxresdefault.jpg</video:thumbnail_loc>
    <video:title>${escXml(pageTitle(v, GRADE_AR[v.grade] ?? v.grade))}</video:title>
    <video:description>${escXml(v.summaryAr)}</video:description>
    <video:player_loc>https://www.youtube.com/embed/${escXml(v.youtubeId)}</video:player_loc>
${sec ? `    <video:duration>${sec}</video:duration>\n` : ''}    <video:publication_date>${escXml(v.uploadDate)}</video:publication_date>
    <video:family_friendly>yes</video:family_friendly>
  </video:video>
</url>`)
  }
  // The grammar and extra-explanation videos have their own pages under
  // /watch/grammar/<slug>/, and each one is a real video entry: they were absent
  // from the video sitemap while they lived only as players inside the hub.
  for (const item of PREP1_LEAVING) {
    if (!item.uploadDate) throw new Error(`generate-watch: no uploadDate for grammar video ${item.youtubeId}`)
    blocks.push(`<url>
  <loc>${BASE}/watch/grammar/${item.slug}/</loc>
  <lastmod>${item.uploadDate.slice(0, 10)}</lastmod>
  <video:video>
    <video:thumbnail_loc>https://i.ytimg.com/vi/${escXml(item.youtubeId)}/maxresdefault.jpg</video:thumbnail_loc>
    <video:title>${escXml(item.titleAr)}</video:title>
    <video:description>${escXml(item.summaryAr)}</video:description>
    <video:player_loc>https://www.youtube.com/embed/${escXml(item.youtubeId)}</video:player_loc>
${Number.isInteger(item.durationSec) ? `    <video:duration>${item.durationSec}</video:duration>\n` : ''}    <video:publication_date>${escXml(item.uploadDate)}</video:publication_date>
    <video:family_friendly>yes</video:family_friendly>
  </video:video>
</url>`)
  }
  return blocks
}

function updateSitemap() {
  // The watch URLs live in their own child sitemap (the video entries are the
  // largest block in the URL set), written whole on every run so regeneration
  // stays idempotent. /sitemap.xml is only the index over the children.
  fs.writeFileSync(SITEMAP, urlsetDocument(sitemapEntries(), { withVideo: VIDEOS.length > 0 }))
  writeSitemapIndex()
}

fs.mkdirSync('public/watch', { recursive: true })
const usedIds = new Set()
for (const video of VIDEOS) {
  validateVideo(video)
  if (usedIds.has(video.id)) throw new Error(`generate-watch: duplicate watch slug ${video.id}`)
  usedIds.add(video.id)
}
// summaryAr lands verbatim in the page's meta description, the video sitemap's
// video:description and the feed, so a bad value ships three times. Two defects
// reached production that way: one summary reused by three different lessons
// (three results competing for one query with one identical snippet), and a
// batch of rows whose summary was cut at exactly 60 characters mid-word, which
// is why a cut shows up as an unclosed bracket and a missing full stop rather
// than as a short text. Both are checked across every row before anything is
// written, so a new row cannot ship either one.
const summaryOwner = new Map()
for (const video of VIDEOS) {
  const summary = String(video.summaryAr ?? '').trim()
  if (!summary) continue
  const owner = summaryOwner.get(summary)
  if (owner) throw new Error(`generate-watch: ${video.id} reuses the summary of ${owner}`)
  summaryOwner.set(summary, video.id)
  const opens = (summary.match(/[([]/g) || []).length
  const closes = (summary.match(/[)\]]/g) || []).length
  if (opens !== closes) {
    throw new Error(`generate-watch: summary for ${video.id} has an unclosed bracket, which is how a truncated summary shows up`)
  }
  // The cut itself: every row that arrived truncated landed at 59 or 60
  // characters, and no legitimate summary in the data is anywhere near that
  // short, so the length is the fingerprint that catches a cut which happens
  // not to leave a bracket open. Some cuts closed their bracket before the
  // guillotine, which is why the length check exists as well.
  if (summary.length <= 60) {
    throw new Error(`generate-watch: summary for ${video.id} is ${summary.length} characters, which is the length of a summary cut at 60`)
  }
  // A prose summary that stops on a letter is a cut the first three checks can
  // miss. Summaries that end in a bare URL are exempt: those 26 science rows
  // carry a link instead of prose (a separate defect, logged in
  // PENDING-followups), and a link is not a sentence that lost its full stop.
  if (!/https?:\/\/\S+$/.test(summary) && !/[.؟?!»)\]"”]$/.test(summary)) {
    throw new Error(`generate-watch: summary for ${video.id} ends on a letter, which is how a cut shows up`)
  }
}
for (const video of VIDEOS) {
  const dir = path.join('public/watch', video.id)
  fs.mkdirSync(dir, { recursive: true })
  // A customPage entry is one whose HTML is written by hand (the placeholder a
  // lesson gets before its video exists, with the slot the publish step fills).
  // The entry still feeds the index and the sitemaps; only the file is left
  // alone. The flag never survives a publish: the entry that carries the video
  // renders normally and the generator takes the page back. So the skip holds
  // only while the row is still unavailable; a row that has a video and still
  // says customPage would otherwise pin hand-written HTML on a live lesson for
  // good, which is the one way this flag could outlive its purpose.
  if (video.customPage && video.unavailable) continue
  fs.writeFileSync(path.join(dir, 'index.html'), renderPage(video))
}
fs.writeFileSync('public/watch/index.html', renderIndex())
fs.writeFileSync('public/watch/search-index.json', JSON.stringify(searchIndex(), null, 1) + '\n')
updateSitemap()

// A moved lesson keeps answering at its old slug. There is no server-side
// redirect on Pages, so the stub carries the canonical, a meta refresh, and one
// visible link - never a 404, and never a second indexable copy of the lesson.
for (const [oldId, targetId] of Object.entries(REDIRECTS)) {
  if (!SAFE_ID.test(oldId) || !SAFE_ID.test(targetId)) throw new Error(`generate-watch: unsafe redirect ${oldId}`)
  const target = BY_ID.get(targetId)
  if (!target) throw new Error(`generate-watch: redirect ${oldId} points at unknown ${targetId}`)
  if (usedIds.has(oldId)) throw new Error(`generate-watch: redirect ${oldId} collides with a live page`)
  const dir = path.join('public/watch', oldId)
  fs.mkdirSync(dir, { recursive: true })
  const url = `${BASE}/watch/${targetId}/`
  const label = escText(String(target.titleAr ?? targetId))
  fs.writeFileSync(path.join(dir, 'index.html'), `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>الدرس اتنقل | ${escText(label)} - Jessica</title>
<link rel="canonical" href="${url}" />
<meta http-equiv="refresh" content="0; url=${url}" />
</head>
<body>
<main>
<h1>الدرس اتنقل</h1>
<p>الدرس ده بقى على صفحته الصح: <a href="${url}">${label}</a></p>
</main>
</body>
</html>
`)
}
console.log(`generate-watch: ${VIDEOS.length} video page(s) + ${Object.keys(REDIRECTS).length} moved-slug page(s) + index, sitemap updated`)
