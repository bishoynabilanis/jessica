/**
 * Builds /watch/grammar/: the home for the Prep 1 English videos that are not
 * book lessons.
 *
 * Twelve of them are the grammar series (one rule each) and twelve are extra
 * explanations of lesson content. They are not rows in the watch layer: that
 * layer is one row per Ministry book lesson, so these live here instead, with
 * their own titles and their own players, and nothing published is lost when a
 * row's video changes.
 *
 * Data: scripts/watch-grammar-data.mjs. Design: /downloads/pr1-remap-design.md.
 */
import fs from 'node:fs'

import { PREP1_LEAVING } from './watch-grammar-data.mjs'

// The biggest thumbnail each video really has, recorded by scripts/og-image-variants.mjs
// (the build never calls the network); a video missing from the map keeps hqdefault.
const OG_VARIANTS = JSON.parse(fs.readFileSync('scripts/og-image-variants.json', 'utf8'))
const OG_FALLBACK = { file: 'hqdefault', width: 480, height: 360 }
function ogImageFor(youtubeId) {
  const size = OG_VARIANTS[youtubeId] || OG_FALLBACK
  return { url: `https://i.ytimg.com/vi/${youtubeId}/${size.file}.jpg`, width: size.width, height: size.height }
}
const BASE = 'https://bishoynabilanis.github.io/jessica'
// The public playlist that holds all twelve grammar videos plus the tense
// round-up, in teaching order. Recreated under the Jessica channel on
// 2026-12-20 (verified from the playlist page: 13 videos, in this order -
// sGkkuMPk2OY, Elth3DzRR28, hpw1DZPs9oU, cSnCctRAHqw, 3DSF5rLoBqY,
// GQ6VUVNMfXg, HTc1cHcsIF4, _IIkZ35cRGA, CLku-tCW5us, 9kpMsnrW2Eo,
// 7CxzsO0c0VU, jCengpgMedw, then the round-up rtOEAGb80Ec).
const GRAMMAR_PLAYLIST = 'https://www.youtube.com/playlist?list=PLeZmKq4ef2mU'
const OUT_DIR = 'public/watch/grammar'
const AR_DIGITS = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩']

const escText = (value) =>
  String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
const escAttr = (value) => escText(value).replace(/"/g, '&quot;')
// JSON string literal (with quotes) safe to embed in an inline <script>:
// JSON.stringify escapes quotes/backslashes, \u003c stops a </script> breakout.
const escJson = (value) => JSON.stringify(String(value)).replace(/</g, '\\u003c')
const arNum = (n) => String(n).replace(/\d/g, (d) => AR_DIGITS[Number(d)])

// Same shape as scripts/generate-watch.mjs: PT<H>M<S> in whole seconds, which is
// what schema.org and the video sitemap both read.
function isoDuration(sec) {
  const h = Math.floor(sec / 3600)
  const m = Math.floor((sec % 3600) / 60)
  const s = sec % 60
  return `PT${h ? `${h}H` : ''}${m}M${s}S`
}

// Prep 1, the only grade these videos belong to. Same wording as GRADE_AR[7]
// in scripts/generate-watch.mjs, so the markup a reader sees and the markup a
// crawler reads call the grade the same thing.
const PREP1_GRADE_AR = 'الأول الإعدادي'

// The lesson pages already carry a WhatsApp share link and a link to the blog;
// these pages had neither, so a reader who wanted to send a rule to another
// parent had nothing to tap. Same URL shape as scripts/generate-watch.mjs:
// wa.me/?text=<what the page is> <its address>.
const BLOG = 'https://jessica-edu-eg.blogspot.com/'
const shareUrl = (what, url) => `https://wa.me/?text=${encodeURIComponent(`${what} ${url}`)}`
// The label names what is being sent, not "the lesson": a rule page is not a
// lesson, and the blog link makes no promise about a written version of it.
const shareLine = (what, url) =>
  `<p class="share"><a href="${escAttr(shareUrl(what, url))}" target="_blank" rel="noopener">شارك على واتساب: ${escText(what)}</a> · <a href="${BLOG}">مدونة جيسيكا</a> · <a href="https://bishoynabilanis.github.io/jessica/welcome/install/">ثبّت جيسيكا على جهازك</a></p>`

function durationLine(video) {
  // A row without a measured duration simply omits the key, exactly like a
  // lesson page does, instead of publishing a length nobody verified.
  return Number.isInteger(video.durationSec) ? `  "duration": "${isoDuration(video.durationSec)}",\n` : ''
}

/**
 * The VideoObject block the /watch/<id>/ lesson pages carry, for a page that has
 * one video and no book lesson behind it. Same fields, same publisher, same
 * thumbnail rule; `name` and `description` are the video's own, which is what
 * the video sitemap entry for this URL already declares, so the two agree.
 *
 * `duration` comes from the video's own player metadata (durationSec in
 * watch-grammar-data.mjs); a row without one omits the key rather than publish a
 * number nobody verified.
 */
/**
 * The BreadcrumbList the lesson pages carry, for a page two levels down: the
 * watch index, then the grammar hub (a real page, and the parent this page links
 * back to), then the video itself. The last item names the page and carries no
 * URL, the same way the lesson pages end their trail.
 */
function breadcrumbJson(video) {
  return `<script type="application/ld+json">
${JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'كل دروس الفيديو', item: `${BASE}/watch/` },
      { '@type': 'ListItem', position: 2, name: 'القواعد والشرح الإضافي', item: `${BASE}/watch/grammar/` },
      { '@type': 'ListItem', position: 3, name: video.titleAr },
    ],
  }, null, 2).replace(/</g, '\\u003c')}
</script>`
}

function videoJsonLd(video) {
  return `<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "VideoObject",
  "name": ${escJson(video.titleAr)},
  "description": ${escJson(video.summaryAr)},
  "thumbnailUrl": ["https://i.ytimg.com/vi/${escAttr(video.youtubeId)}/maxresdefault.jpg"],
  "uploadDate": "${escAttr(video.uploadDate)}",
${durationLine(video)}  "embedUrl": "https://www.youtube-nocookie.com/embed/${escAttr(video.youtubeId)}",
  "contentUrl": "https://www.youtube.com/watch?v=${escAttr(video.youtubeId)}",
  "inLanguage": "ar",
  "isFamilyFriendly": true,
  "educationalLevel": ${escJson(PREP1_GRADE_AR)},
  "learningResourceType": "Video lesson",
  "publisher": { "@type": "Organization", "name": "Jessica جيسيكا",
    "url": "${BASE}/",
    "logo": { "@type": "ImageObject", "url": "${BASE}/icons/icon-512.png" } }
}
</script>`
}

/** The English topic of a book lesson, for the extras' "this explains" line. */
function lessonTopic(slug) {
  const file = `scripts/articles/data/${slug}.json`
  if (!fs.existsSync(file)) throw new Error(`generate-watch-grammar: no article data for ${slug}`)
  const data = JSON.parse(fs.readFileSync(file, 'utf8'))
  if (!data.topic_en) throw new Error(`generate-watch-grammar: ${slug} has no topic_en`)
  return data.topic_en
}

function card(video) {
  // The unit line is the rule's unit, not a lesson slot: the row a grammar video
  // used to fill is not a lesson it teaches, so the card never prints "الدرس N".
  // An extra card names the lesson it explains, and a video that explains no
  // single lesson (a general revision) names none.
  const where = `الوحدة ${arNum(video.unit)}`
  // Only the lines that exist are printed: an empty line here would put a blank
  // line in the HTML where a missing element would have gone.
  const lines = [
    '    <li>',
    `      <h3><a href="./${escAttr(video.slug)}/">${escText(video.titleAr)}</a></h3>`,
    ...(video.kind === 'extra'
      ? (video.nearestLesson
        ? [`      <p class="explains">شرح إضافي لدرس: ${escText(lessonTopic(video.nearestLesson))}</p>`]
        : [])
      : [`      <p class="where">${where}</p>`]),
    // The hub lists the videos, it does not play them: each one already has its own
    // page under ./<slug>/, and a video only counts as "on a watch page" for Google
    // when that page is the video's own (24 players on one URL is what Search Console
    // reported as "Video isn't on a watch page"). The thumbnail keeps the look.
    `      <a class="thumb" href="./${escAttr(video.slug)}/"><img src="https://i.ytimg.com/vi/${escAttr(video.youtubeId)}/hqdefault.jpg" alt="${escAttr(video.titleAr)}" width="560" height="315" loading="lazy"></a>`,
    `      <p class="summary">${escText(video.summaryAr)}</p>`,
    '    </li>',
  ]
  return lines.join('\n')
}

function section(title, intro, items) {
  return `  <section>
    <h2>${title}</h2>
    <p>${intro}</p>
    <ul class="cards">
${items.map(card).join('\n')}
    </ul>
  </section>`
}

const grammar = PREP1_LEAVING.filter((v) => v.kind === 'grammar')
const extra = PREP1_LEAVING.filter((v) => v.kind === 'extra')

// A silent duplicate would put two players of the same video on the page, and a
// video missing here is a video that leaves the watch layer with nowhere to go.
const seen = new Set()
for (const v of PREP1_LEAVING) {
  if (!/^[A-Za-z0-9_-]{11}$/.test(v.youtubeId)) throw new Error(`generate-watch-grammar: bad id for ${v.id}`)
  if (seen.has(v.youtubeId)) throw new Error(`generate-watch-grammar: duplicate video ${v.youtubeId}`)
  seen.add(v.youtubeId)
  // An extra must say which lesson it explains, or say so explicitly with null:
  // a missing key is a data mistake, null is a decision (a general revision).
  // A duration is optional, but a wrong one is worse than none: it must be a
  // whole number of seconds from the video's own player metadata.
  if ('durationSec' in v && (!Number.isInteger(v.durationSec) || v.durationSec <= 0 || v.durationSec > 3600)) {
    throw new Error(`generate-watch-grammar: ${v.id} durationSec must be whole seconds under an hour`)
  }
  if (v.kind === 'extra' && !('nearestLesson' in v)) throw new Error(`generate-watch-grammar: ${v.id} needs nearestLesson`)
  if (v.kind === 'extra' && v.nearestLesson !== null && typeof v.nearestLesson !== 'string') {
    throw new Error(`generate-watch-grammar: ${v.id} nearestLesson must be a slug or null`)
  }
}
if (grammar.length !== 12 || extra.length !== 12) {
  throw new Error(`generate-watch-grammar: expected 12 grammar + 12 extra, got ${grammar.length} + ${extra.length}`)
}

const h1 = 'قواعد إنجليزي أولى إعدادي: فيديوهات القواعد والشرح الإضافي'
const description = 'فيديوهات قواعد إنجليزي أولى إعدادي الترم الأول (شرح كل قاعدة لوحدها) وفيديوهات شرح إضافية لمواضيع دروس الكتاب - Jessica'

const html = `<!DOCTYPE html>
<!-- File path: /watch/grammar/index.html -->
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<meta name="robots" content="index,follow,max-image-preview:large" />
<title>${escText(h1)} - Jessica</title>
<meta name="description" content="${escAttr(description)}" />
<link rel="canonical" href="${BASE}/watch/grammar/" />
<link rel="alternate" type="application/rss+xml" title="Jessica — أحدث الدروس والمقالات" href="${BASE}/welcome/feed.xml">
<meta property="og:type" content="website" />
<meta property="og:title" content="${escAttr(h1)}" />
<meta property="og:description" content="${escAttr(description)}" />
<meta property="og:url" content="${BASE}/watch/grammar/" />
<meta property="og:image" content="${BASE}/og.jpg" />
<meta property="og:image:width" content="1200" />
<meta property="og:image:height" content="630" />
<meta property="og:image:alt" content="قواعد الإنجليزي بالفيديو - Jessica" />
<meta name="twitter:card" content="summary_large_image" />
<script type="application/ld+json">
{"@context":"https://schema.org","@type":"CollectionPage","name":${JSON.stringify(h1)},"description":${JSON.stringify(description)},"url":"${BASE}/watch/grammar/","inLanguage":"ar"}
</script>
<style>
main { max-width: 36rem; margin: 0 auto; padding: 0 0.75rem; }
.term-review a,a.term-review,.grade-playlist a,a.grade-playlist{display:inline-flex;align-items:center;min-height:44px;padding:11px 8px}
.cards { list-style: none; margin: 0; padding: 0; display: grid; gap: 1.5rem; }
.cards li { border: 1px solid #ddd; border-radius: 0.6rem; padding: 0.75rem; }
.cards h3 { margin: 0 0 0.25rem; font-size: 1.05rem; }
.cards .where { margin: 0 0 0.5rem; font-size: 0.85rem; color: #555; }
.cards .explains { margin: 0 0 0.5rem; font-size: 0.85rem; color: #0a5b50; }
.cards .summary { margin: 0.5rem 0 0; font-size: 0.9rem; color: #333; }
iframe { display: block; width: 100%; max-width: 560px; aspect-ratio: 16 / 9; height: auto; }
.thumb img { display: block; width: 100%; max-width: 560px; aspect-ratio: 16 / 9; height: auto; object-fit: cover; border-radius: 12px; }
a { color: #0b7d6e; }
a:hover { color: #064e45; text-decoration: underline; }
.skip{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
.skip:focus{position:static;width:auto;height:auto;overflow:visible;clip-path:none;display:inline-block;margin:8px 0;padding:10px 18px;background:#0b7d6e;color:#fff;border-radius:0 0 12px 12px}
</style>
</head>
<body>
<a class="skip" href="#main">تخطَّ إلى المحتوى</a>
<main id="main" tabindex="-1">
  <h1>${escText(h1)}</h1>
  <p>دي فيديوهات إنجليزي أولى إعدادي الترم الأول اللي مش دروس كتاب: القواعد بشرح كل قاعدة لوحدها، وشروحات إضافية بتغطي نفس مواضيع دروس الكتاب. دروس الكتاب نفسها ليها صفحة لكل درس في <a href="../">كل دروس الفيديو</a>.</p>
${section('القواعد', `كل فيديو بيشرح قاعدة واحدة بقاعدة الكتاب، من غير ما يتعلّق بدرس معيّن. <a href="${GRAMMAR_PLAYLIST}">القواعد كلها في قائمة تشغيل على يوتيوب</a>.`, grammar)}
${section('شرح إضافي', 'فيديوهات شرح لمواضيع من دروس الكتاب، زيادة على فيديو الدرس نفسه.', extra)}
  <nav>
    <p><a href="../">كل دروس الفيديو</a> · <a href="../../welcome/grades/prep-1/english/">كتاب إنجليزي أولى إعدادي</a> · <a href="../../articles/review-t1-prep-1/">مراجعة الترم الأول</a></p>
    <p><a href="${BASE}/">جرّب تطبيق جيسيكا مجاناً</a> | <a href="https://www.youtube.com/@JessicaEduEG">قناة جيسيكا على يوتيوب</a></p>
${shareLine('قواعد إنجليزي أولى إعدادي بالفيديو', `${BASE}/watch/grammar/`)}
  </nav>
</main>
</body>
</html>
`

fs.mkdirSync(OUT_DIR, { recursive: true })
fs.writeFileSync(`${OUT_DIR}/index.html`, html)
console.log(`watch grammar page written: ${grammar.length} grammar + ${extra.length} extra`)

/**
 * One page per video, so a single rule has its own URL to be found and shared
 * by, instead of existing only as a player inside the hub. The hub stays the
 * index: every page links back to it, and the grammar pages carry the playlist.
 */
function videoPage(video, prev, next) {
  const isGrammar = video.kind === 'grammar'
  // A general revision explains no single lesson, so it names none (same rule as
  // the hub card).
  const meta = isGrammar
    ? `الوحدة ${arNum(video.unit)} · قاعدة`
    : video.nearestLesson
      ? `شرح إضافي لدرس: ${escText(lessonTopic(video.nearestLesson))}`
      : 'شرح إضافي'
  const links = [
    `<a href="../">كل القواعد والشرح الإضافي</a>`,
    isGrammar ? `<a href="${GRAMMAR_PLAYLIST}">القواعد كلها في قائمة تشغيل على يوتيوب</a>` : '',
    prev ? `<a href="../${escAttr(prev.slug)}/">السابق: ${escText(prev.titleAr)}</a>` : '',
    next ? `<a href="../${escAttr(next.slug)}/">التالي: ${escText(next.titleAr)}</a>` : '',
  ].filter(Boolean)
  return `<!DOCTYPE html>
<!-- File path: /watch/grammar/${video.slug}/index.html -->
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<meta name="robots" content="index,follow,max-image-preview:large" />
<title>${escText(video.titleAr)} - Jessica</title>
<meta name="description" content="${escAttr(video.summaryAr)}" />
<link rel="canonical" href="${BASE}/watch/grammar/${video.slug}/" />
<link rel="alternate" type="application/rss+xml" title="Jessica — أحدث الدروس والمقالات" href="${BASE}/welcome/feed.xml">
<meta property="og:type" content="video.other" />
<meta property="og:title" content="${escAttr(video.titleAr)}" />
<meta property="og:description" content="${escAttr(video.summaryAr)}" />
<meta property="og:image" content="${escAttr(ogImageFor(video.youtubeId).url)}" />
<meta property="og:image:width" content="${ogImageFor(video.youtubeId).width}" />
<meta property="og:image:height" content="${ogImageFor(video.youtubeId).height}" />
<meta property="og:image:alt" content="${escAttr(video.titleAr)}" />
<meta property="og:url" content="${BASE}/watch/grammar/${video.slug}/" />
<meta property="og:video" content="https://www.youtube.com/embed/${escAttr(video.youtubeId)}" />
<meta property="og:video:secure_url" content="https://www.youtube-nocookie.com/embed/${escAttr(video.youtubeId)}" />
<meta property="og:video:type" content="text/html" />
<meta name="twitter:card" content="summary_large_image" />
${videoJsonLd(video)}
${breadcrumbJson(video)}
<style>
main { max-width: 36rem; margin: 0 auto; padding: 0 0.75rem; }
.term-review a,a.term-review,.grade-playlist a,a.grade-playlist{display:inline-flex;align-items:center;min-height:44px;padding:11px 8px}
.meta { color: #555; font-size: 0.9rem; margin: 0 0 0.75rem; }
iframe { display: block; width: 100%; max-width: 560px; aspect-ratio: 16 / 9; height: auto; }
nav { margin-top: 1.25rem; display: grid; gap: 0.5rem; }
/* The pages are light, so the site's teal is the dark one the skip link uses:
   the default browser blue is the one colour on the page that belongs to no
   design here. */
a { color: #0b7d6e; }
a:hover { color: #064e45; text-decoration: underline; }
.skip{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
.skip:focus{position:static;width:auto;height:auto;overflow:visible;clip-path:none;display:inline-block;margin:8px 0;padding:10px 18px;background:#0b7d6e;color:#fff;border-radius:0 0 12px 12px}
</style>
</head>
<body>
<a class="skip" href="#main">تخطَّ إلى المحتوى</a>
<main id="main" tabindex="-1">
  <h1>${escText(video.titleAr)}</h1>
  ${publishedTime(video)}

  <p class="meta">${meta}</p>
  <iframe width="560" height="315" src="https://www.youtube-nocookie.com/embed/${escAttr(video.youtubeId)}" title="${escAttr(video.titleAr)}" loading="lazy" allowfullscreen></iframe>
  <p>${escText(video.summaryAr)}</p>
  <nav>
${links.map((l) => `    <p>${l}</p>`).join('\n')}
${shareLine(video.titleAr, `${BASE}/watch/grammar/${video.slug}/`)}
  </nav>
</main>
</body>
</html>
`
}

/* The date a grammar video went up, in the same words and digits the article pages
   use. The value is the video's own uploadDate, read in its own timezone (idea 256). */
const AR_MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر']
function arabicDate(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || ''))
  if (!m) return ''
  const digit = (x) => String(x).replace(/[0-9]/g, (d) => AR_DIGITS[Number(d)])
  return `${digit(Number(m[3]))} ${AR_MONTHS[Number(m[2]) - 1]} ${digit(m[1])}`
}
function publishedTime(video) {
  const iso = video && video.uploadDate
  const label = arabicDate(iso)
  if (!iso || !label) return ''
  return `<p class="pubdate" style="color:#6b7280;font-size:15px;margin:6px 0 14px"><time datetime="${escAttr(iso)}">${label}</time></p>`
}

const seenSlugs = new Set()
for (const group of [grammar, extra]) {
  group.forEach((video, index) => {
    if (!/^[a-z0-9-]+$/.test(video.slug || '')) throw new Error(`generate-watch-grammar: bad slug for ${video.id}`)
    if (seenSlugs.has(video.slug)) throw new Error(`generate-watch-grammar: duplicate slug ${video.slug}`)
    seenSlugs.add(video.slug)
    const dir = `${OUT_DIR}/${video.slug}`
    fs.mkdirSync(dir, { recursive: true })
    fs.writeFileSync(`${dir}/index.html`, videoPage(video, group[index - 1], group[index + 1]))
  })
}
console.log(`watch grammar pages written: ${grammar.length} grammar + ${extra.length} extra, plus the hub`)
