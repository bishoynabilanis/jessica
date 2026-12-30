/**
 * Guard for the sitemap lastmod rule.
 *
 * Three things have to stay true, and each one has already been broken once in
 * this repo's history:
 *   1. a shared head change is not a content change — adding or removing the
 *      manifest / apple-touch-icon / theme-color tags must leave a page's
 *      fingerprint alone (PR #409 stamped the whole sitemap with the build day
 *      by adding them);
 *   2. a real change still moves the fingerprint — the body, the title, the
 *      description;
 *   3. running the pinner twice rewrites nothing, so a rebuild commits nothing.
 *
 * SITEMAP_LASTMOD_BAD=1 asserts the pre-fix behaviour on purpose, so the run
 * fails: that is how we know the guard bites.
 */
import fs from 'node:fs'
import crypto from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { contentFingerprint, keptPinnedDate, legacyFingerprints, shellFingerprint, todayDubai, SHARED_HEAD_TAGS } from './head-links.mjs'

const BAD = process.env.SITEMAP_LASTMOD_BAD === '1'
const failures = []

const page = (title, body) => `<!doctype html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8">
<title>${title}</title>
<meta name="description" content="وصف">
</head>
<body>${body}</body>
</html>
`

const base = page('عنوان', 'المحتوى')
const up = '../../'
const shared = SHARED_HEAD_TAGS.map(([, , tag]) => tag(up)).join('\n')
const withTags = base.replace('</title>', `</title>\n${shared}`)

// 1. shared head tags do not move the fingerprint
const sameAfterTags = contentFingerprint(base) === contentFingerprint(withTags)
if (BAD ? sameAfterTags : !sameAfterTags) {
  failures.push(`shared head tags ${BAD ? 'did not change' : 'changed'} the content fingerprint`)
}

// 1b. the feed link is shared head markup too: adding it must not move the
//     fingerprint (it is in SHARED_HEAD_STRIP, not written by any normalizer)
const feedLink = '<link rel="alternate" type="application/rss+xml" title="Jessica" href="../../feed.xml">'
const withFeed = base.replace('</title>', `</title>\n${feedLink}`)
if (contentFingerprint(base) !== contentFingerprint(withFeed)) {
  failures.push('the feed link changed the content fingerprint')
}

// 1c. shared body lines are template too: the /learn/ line, the quiz link and the
//     term-review line are written into every lesson by its generator. Adding the
//     /learn/ line to 113 lesson pages moved 113 lastmod entries on the day their
//     content did not change (PR #444).
const bodyLines = [
  '<p class="learn-hub"><a href="../../learn/">شوف الشروحات مرتّبة بالصف والترم</a></p>',
  '<p class="quiz-link"><a href="../../welcome/quiz/prep-3/">جرّب الاختبار</a></p>',
  '<p class="term-review"><a href="../review-t1-prep-3/">مراجعة الترم</a></p>',
]
for (const line of bodyLines) {
  const withLine = base.replace('المحتوى', `المحتوى\n${line}`)
  if (contentFingerprint(base) !== contentFingerprint(withLine)) {
    failures.push(`a shared body line moved the fingerprint: ${line.slice(0, 40)}`)
  }
}
// and a paragraph that merely starts like one of them is content, not template
const lookalike = base.replace('المحتوى', '<p class="learn-hub-copy">شرح مختلف تمامًا</p>')
if (contentFingerprint(base) === contentFingerprint(lookalike)) {
  failures.push('a lookalike paragraph was stripped as if it were the shared line')
}

// 2. real changes do
for (const [what, changed] of [
  ['body', base.replace('المحتوى', 'محتوى تاني')],
  ['title', base.replace('عنوان', 'عنوان تاني')],
  ['description', base.replace('وصف', 'وصف تاني')],
]) {
  if (contentFingerprint(base) === contentFingerprint(changed)) failures.push(`a ${what} change did not move the fingerprint`)
}

// 3. the app shell fingerprint is stable and looks like a sha1
const shell = shellFingerprint()
if (!/^[0-9a-f]{40}$/.test(shell)) failures.push(`shell fingerprint is not a sha1: ${shell}`)
if (shellFingerprint() !== shell) failures.push('shell fingerprint is not stable between calls')

// 4. the pinner's "today" is the Dubai date, not UTC: a build at 01:00 Dubai
//    must not stamp yesterday
const dubai = todayDubai()
if (!/^\d{4}-\d{2}-\d{2}$/.test(dubai)) failures.push(`Dubai date is not YYYY-MM-DD: ${dubai}`)
// Fixed instants, not a second copy of the same expression: 21:30Z is already
// the next day in Dubai, and 20:30Z is the boundary that used to be wrong.
for (const [instant, want] of [
  ['2026-12-27T21:30:00Z', '2026-12-28'],
  ['2026-12-28T20:30:00Z', '2026-12-29'],
  ['2026-12-28T19:59:59Z', '2026-12-28'],
]) {
  const got = todayDubai(new Date(instant))
  if (got !== want) failures.push(`todayDubai(${instant}) = ${got}, expected ${want}`)
}

// 4b. the rule change alone must not re-date a page: a manifest entry hashed under
//     the old rule keeps its date when only the rule changed.
const legacyOf = (html) => legacyFingerprints(html)
const migrated = legacyOf(base).some((hash) => legacyOf(withTags).includes(hash))
if (!migrated) failures.push('the legacy fingerprints are not stable across a shared head tag')

// 4c. the social block is not content: a page that only changed its picture, its
//     size or its alt keeps its date (three metadata releases in one day re-dated
//     423, 320, then all 617 URLs).
const pictureBlock = ['og:image" content="https://x/og.jpg', 'og:image:width" content="1200', 'og:image:height" content="630', 'og:image:alt" content="نص بديل']
  .map((tag) => `<meta property="${tag}">`).join('\n')
const withPicture = base.replace('</title>', `</title>\n${pictureBlock}`)
if (contentFingerprint(base) !== contentFingerprint(withPicture)) failures.push('a change to the picture block moved the fingerprint')
const withTitle = base.replace('</title>', '</title>X')
if (contentFingerprint(base) === contentFingerprint(withTitle)) failures.push('a change to the title did not move the fingerprint')

// 4d. the stylesheet is template, not content: a shared CSS fix (idea 265's 44px
//     share link) must not re-date the pages that carry it, and the preview-size
//     robots line is a shared head tag like any other.
const styled = base.replace('</head>', '<style>a{color:#0a58ca}</style>\n</head>')
const restyled = base.replace('</head>', '<style>a{color:#0a58ca}a.share{min-height:44px}</style>\n</head>')
if (contentFingerprint(styled) !== contentFingerprint(restyled)) failures.push('a change to the stylesheet moved the fingerprint')
const withRobots = base.replace('</head>', '<meta name="robots" content="index,follow,max-image-preview:large">\n</head>')
if (contentFingerprint(base) !== contentFingerprint(withRobots)) failures.push('the preview-size robots line moved the fingerprint')
// A page that loses its whole stylesheet is a real change: the block is replaced by
// a marker, not deleted, so dropping it still moves the fingerprint.
const unstyled = base.replace('<style>a{color:#0a58ca}</style>\n', '')
if (contentFingerprint(styled) === contentFingerprint(unstyled)) failures.push('losing the stylesheet did not move the fingerprint')
const withNoindex = base.replace('</head>', '<meta name="robots" content="noindex,follow">\n</head>')
if (contentFingerprint(base) === contentFingerprint(withNoindex)) failures.push('switching a page to noindex did not move the fingerprint')

// 4e. a page that only met a rule change keeps the date it earned, even when that
//     date is not today. Checked on the decision the pinner itself uses, so the test
//     does not depend on every date in the manifest already being today's.
const realPage = fs.readFileSync('public/articles/index.html', 'utf8')
const oldEntry = { hash: legacyFingerprints(realPage)[0], date: '2026-11-05' }
if (keptPinnedDate(oldEntry, realPage) !== '2026-11-05') failures.push('a page that only met a rule change lost its date')
const editedPage = realPage.replace('</title>', '</title>X')
if (keptPinnedDate(oldEntry, editedPage) !== null) failures.push('a page whose content changed kept its old date')

// 5. the pinner is idempotent: a second run must rewrite nothing
const FILES = ['public/sitemap-pages.xml', 'public/sitemap-articles.xml', 'public/sitemap-watch.xml', 'public/sitemap.xml', 'scripts/sitemap-lastmod.json']
const hashOf = (file) => (fs.existsSync(file) ? crypto.createHash('sha1').update(fs.readFileSync(file)).digest('hex') : null)
const before = FILES.map(hashOf)
const out = execFileSync('node', ['scripts/generate-sitemap-lastmod.mjs'], { encoding: 'utf8' })
const after = FILES.map(hashOf)
if (before.some((h, i) => h !== after[i])) failures.push(`a second run rewrote a file: ${out.trim()}`)
if (!/ 0 changed/.test(out)) failures.push(`a second run changed a date: ${out.trim()}`)

if (failures.length) {
  console.error(failures.join('\n'))
  process.exit(1)
}
console.log(
  `sitemap lastmod rule: ok (shared head tags ignored, body/title/description counted, second run rewrites nothing${BAD ? '; BAD control bit' : ''})`,
)
