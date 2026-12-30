// The three tags that every generated page shares, in one place: the head
// normalizer writes them, and the sitemap pinner ignores them when it decides
// whether a page's content changed. Keeping the definition here is what stops
// the two from drifting apart — a shared-head edit must never look like a
// content change to a crawler.
import crypto from 'node:crypto'
import { SAME_AS as ORG_SAME_AS } from './add-org-sameas.mjs'
import fs from 'node:fs'
import path from 'node:path'

/**
 * Today's date in Dubai, as YYYY-MM-DD.
 *
 * The blog and the audience are in Egypt and the Gulf, and the build machine
 * runs in UTC: between 00:00 and 04:00 Dubai a UTC "today" would stamp a page
 * that just changed with yesterday's date. A lastmod that is a day old on the
 * day of the change is the kind of drift this whole file exists to avoid.
 */
export function todayDubai(instant = new Date()) {
  // formatToParts rather than trusting a locale's own layout: en-CA happens to
  // render YYYY-MM-DD today, and a locale data change would quietly break the
  // format the sitemap needs.
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Dubai',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(instant)
  const part = (type) => parts.find((p) => p.type === type)?.value || ''
  return `${part('year')}-${part('month')}-${part('day')}`
}

/**
 * Shared head tags that no normalizer writes: the fingerprint must ignore them
 * too. A tag the site adds to every page in one commit is not a content change
 * on any of them, and treating it as one re-stamps the whole sitemap with the
 * build day — the #409 regression class this file exists to prevent.
 */
/* Body blocks that are template, not content: one line of navigation the page
   generator writes into every lesson (the /learn/ line, the quiz link, the term
   review), each a single <p> with one link and no nested markup. They are stripped
   from the fingerprint for the same reason the head tags are: adding the /learn/
   line to 113 lesson pages moved 113 lastmod entries on a day their teaching
   content did not change. A precise element match, never a loose regex, so a real
   paragraph that happens to start the same way still counts. */
export const SHARED_BODY_STRIP = [
  ['learn-hub', /<p class="learn-hub">[^\n]*?<\/p>/i],
  ['quiz-link', /<p class="quiz-link">[^\n]*?<\/p>/i],
  ['blog-grade', /<p class="blog-grade">[^\n]*?<\/p>/i],
  ['term-review', /<p class="term-review">[^\n]*?<\/p>/i],
  // The watch page's own upload date (idea 256) repeats the date the page already
  // declares in its VideoObject, so it must not read as a content change.
  ['watch-pubdate', /<p class="pubdate"[^>]*><time[^>]*>[^<]*<\/time><\/p>/i],
]

export const SHARED_HEAD_STRIP = [
  ['feed', /<link[^>]+rel=["']alternate["'][^>]+type=["']application\/rss\+xml["'][^>]*>/i],
  // The two article date tags (idea 253) ride on every article page's Open Graph
  // block. They carry the date the page already declares in its JSON-LD, so adding
  // them must not read as a content change on 134 pages.
  ['article-published', /<meta[^>]+property=["']article:published_time["'][^>]*>/i],
  ['article-modified', /<meta[^>]+property=["']article:modified_time["'][^>]*>/i],
  // The hub structured data (idea 254) is additive: it repeats the trail and the
  // lesson links the page already prints, so it must not read as a content change.
  ['hub-jsonld-breadcrumb', /<script[^>]+data-hub=["']breadcrumb["'][^>]*>[\s\S]*?<\/script>/i],
  ['hub-jsonld-items', /<script[^>]+data-hub=["']items["'][^>]*>[\s\S]*?<\/script>/i],
  // IDEA 265: the preview-size robots line, exactly as the generators write it.
  // Precise on the value, never a loose <meta name="robots"> match: a page that
  // switches to noindex or nofollow is a real content change and must still count.
  ['robots-preview', /<meta[^>]+name=["']robots["'][^>]+content=["']index,follow,max-image-preview:large["'][^>]*>/i],
]

/* A page's stylesheet is template, not content: the same <style> block is written
   into every page a generator builds, so a shared CSS fix (IDEA 265's 44px share
   link) must not read as a content change on 148 pages. Only the presentation
   block is ignored; what the page says still counts. */
const STYLE_BLOCK = /<style>[\s\S]*?<\/style>/i

/* The picture block a link preview reads (og:image and its size and alt, plus the
   twitter equivalents). og:title and og:description mirror the page's own title and
   description, which stay counted: changing what a page says about itself is a
   content change; telling a preview how big the picture is, or which picture, is
   not. Without this, three metadata-only releases in one day re-dated 423, then
   320, then all 617 URLs (main, 2026-12-30). */
export const SOCIAL_HEAD_STRIP = [
  ['og-image', /<meta[^>]+property=["']og:image["'][^>]*>/i],
  ['og-image-size-alt', /<meta[^>]+property=["']og:image:(?:width|height|alt)["'][^>]*>/i],
  ['twitter-card', /<meta[^>]+name=["']twitter:card["'][^>]*>/i],
  ['twitter-image', /<meta[^>]+name=["']twitter:image(?::alt)?["'][^>]*>/i],
]

// Order matters twice over: it is the order the normalizer inserts a missing
// block in, and it must match the order the committed pages already carry,
// otherwise every rebuild rewrites all 377 pages with the same five tags in a
// different order. #418 was exactly that: a "title sync" whose whole diff was
// this reordering. A page that already has a tag is never touched, so the list
// below is the committed order, and test-head-links.mjs fails if a rebuild
// stops being a no-op.
export const SHARED_HEAD_TAGS = [
  ['og-locale', /<meta[^>]+property=["']og:locale["'][^>]*>/i, (up, html = '') => `<meta property="og:locale" content="${/<html[^>]*\blang=["']en/i.test(html) ? 'en_GB' : 'ar_EG'}">`],
  ['og-site-name', /<meta[^>]+property=["']og:site_name["'][^>]*>/i, () => '<meta property="og:site_name" content="Jessica">'],
  ['manifest', /<link[^>]+rel=["']manifest["'][^>]*>/i, (up) => `<link rel="manifest" href="${up}manifest.webmanifest">`],
  ['apple-touch-icon', /<link[^>]+rel=["']apple-touch-icon["'][^>]*>/i, (up) => `<link rel="apple-touch-icon" href="${up}icons/icon-192.png">`],
  ['theme-color', /<meta[^>]+name=["']theme-color["'][^>]*>/i, () => '<meta name="theme-color" content="#05070f">'],
  // Analytics. One line on purpose: the strip regex below has to remove the
  // whole blob from the fingerprint, or adding it would re-date all 612 pages.
  // Loaded only when the usage-counter switch in Settings is on, so the switch
  // stops GA4 instead of merely changing what it reports. Child-directed:
  // no Google signals, no ad personalisation, restricted data processing, and
  // client_storage 'none' so GA4 writes no cookie and keeps no identifier.
  // The birthday card page is excluded on purpose: its own check bans every
  // network call and every storage API on that page, and analytics on a page
  // that takes a child's first name would break the promise it makes.
  ['ga4', /<script>\/\*jessica-analytics\*\/[\s\S]*?<\/script>/i, () => "<script>/*jessica-analytics*/(function(){var on=true;try{var p=JSON.parse(localStorage.getItem('jessica-profile-v1')||'{}');on=!(p&&p.state&&p.state.settings&&p.state.settings.shareCounts===false)}catch(e){}window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}window.gtag=gtag;gtag('consent','default',{ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied',analytics_storage:on?'granted':'denied'});gtag('js',new Date());if(!on)return;var s=document.createElement('script');s.async=true;s.src='https://www.googletagmanager.com/gtag/js?id=G-BQLSH38EKT';document.head.appendChild(s);gtag('config','G-BQLSH38EKT',{allow_google_signals:false,allow_ad_personalization_signals:false,restricted_data_processing:true,client_storage:'none'});})();</script>", (file) => /(^|\/)birthday\//.test(file.replace(/\\/g, '/'))],
  // Per-language, not one value for the whole site: the English pages declare
  // lang="en" and must not claim an Arabic locale. The generators that already
  // wrote a locale used en_GB, so that is what a missing English one gets.
]

/**
 * A page's content fingerprint: its bytes with the shared head tags removed.
 *
 * Every other byte still counts, so a real edit — a title, a description, a
 * paragraph, a date in the body — moves the fingerprint, and so does any tag a
 * generator writes for one page only. Adding, removing or moving a shared head
 * tag does not, whether a normalizer writes it (SHARED_HEAD_TAGS) or the site
 * ships it another way (SHARED_HEAD_STRIP) — the whole point, since #409 added
 * three of them to 612 pages and stamped every sitemap entry with the build
 * day, and the feed link on 245 pages would have done the same.
 */
export function stripShared(html, extraHead = []) {
  let stripped = html
  // Body lines go first, and take the newline they sat on with them: a line added
  // to a page leaves no stray blank line behind, which would otherwise be the
  // fingerprint difference the strip exists to avoid.
  for (const [, re] of SHARED_BODY_STRIP) {
    stripped = stripped.replace(new RegExp(`\\r?\\n?[ \\t]*${re.source}[ \\t]*\\r?\\n?`, 'gi'), '')
  }
  stripped = stripped.replace(new RegExp(STYLE_BLOCK.source, 'gi'), '<style></style>')
  for (const [, re] of [...SHARED_HEAD_TAGS, ...SHARED_HEAD_STRIP, ...extraHead]) {
    // Drop the tag together with the whitespace it sat on, so a tag on its own
    // line leaves no blank line behind and an inline tag leaves no double space.
    stripped = stripped.replace(new RegExp(`[ \\t]*${re.source}[ \\t]*\\r?\\n?`, 'gi'), '')
  }
  return stripped
}

/**
 * scripts/add-org-sameas.mjs adds the channel and the Facebook page to every
 * Organization node. Those two values alone must not move a page's lastmod, while
 * any other change to the structured data still should: every JSON-LD block is
 * re-read, our two URLs are taken out of sameAs, and the block is written back in
 * one canonical form so a page hashes the same before and after the step runs.
 */
export function canonicalLd(html) {
  return html.replace(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g, (block, body) => {
    let parsed
    try {
      parsed = JSON.parse(body)
    } catch {
      return block
    }
    const visit = (node) => {
      if (Array.isArray(node)) return node.forEach(visit)
      if (!node || typeof node !== 'object') return
      if (node.sameAs !== undefined) {
        const list = Array.isArray(node.sameAs) ? node.sameAs : [node.sameAs]
        const rest = list.filter((url) => !ORG_SAME_AS.includes(url))
        if (rest.length) node.sameAs = rest
        else delete node.sameAs
      }
      Object.values(node).forEach(visit)
    }
    visit(parsed)
    return `<script type="application/ld+json">${JSON.stringify(parsed)}</script>`
  })
}

export function contentFingerprint(html) {
  return crypto.createHash('sha1').update(canonicalLd(stripShared(html, SOCIAL_HEAD_STRIP))).digest('hex')
}

/**
 * The rule as it stood before SHARED_BODY_STRIP existed: head tags stripped, body
 * blocks left in. The manifest was written with it, so the pinner compares against
 * it once per page and keeps the pinned date when only the rule changed, instead of
 * re-dating every page that carries a shared line.
 */
export function legacyFingerprints(html) {
  // Every rule this manifest was ever written with, newest first. The pinner keeps
  // the date a page already earned when only the rule changed.
  const hashOf = ({ body = [], head = [], style = 'keep' }) => {
    let stripped = html
    for (const [, re] of body) {
      stripped = stripped.replace(new RegExp(`\\r?\\n?[ \\t]*${re.source}[ \\t]*\\r?\\n?`, 'gi'), '')
    }
    // 'strip' is the rule the manifest was last written with (the block deleted
    // outright); 'mark' is today's (the block replaced by an empty marker, so a page
    // that loses its stylesheet entirely still moves).
    if (style === 'strip') stripped = stripped.replace(new RegExp(`[ \\t]*${STYLE_BLOCK.source}[ \\t]*\\r?\\n?`, 'gi'), '')
    if (style === 'mark') stripped = stripped.replace(new RegExp(STYLE_BLOCK.source, 'gi'), '<style></style>')
    for (const [, re] of head) {
      stripped = stripped.replace(new RegExp(`[ \\t]*${re.source}[ \\t]*\\r?\\n?`, 'gi'), '')
    }
    return crypto.createHash('sha1').update(canonicalLd(stripped)).digest('hex')
  }
  const allHead = [...SHARED_HEAD_TAGS, ...SHARED_HEAD_STRIP]
  // No manifest was ever written with the preview-size robots line stripped: 468
  // pages carried that line before the strip existed, so a legacy hash that removes
  // it can never match one of their pinned dates (Ibrahim, #464). Every rule below
  // therefore leaves the line in place, exactly as it was when the hash was written.
  const legacyHead = [...SHARED_HEAD_TAGS, ...SHARED_HEAD_STRIP.filter(([name]) => name !== 'robots-preview')]
  const social = [...legacyHead, ...SOCIAL_HEAD_STRIP]
  // The rule the manifest was written with until the stylesheet marker went in: body
  // lines, head tags and the social block stripped, the <style> block deleted whole.
  const styleStripped = hashOf({ body: SHARED_BODY_STRIP, head: social, style: 'strip' })
  // The rule this file used until the stylesheet stopped counting: the same strips,
  // the <style> block still counted.
  const withStyle = hashOf({ body: SHARED_BODY_STRIP, head: social })
  // The rule before that: head tags and the shared body lines stripped, the social
  // block still counted.
  const beforeSocial = hashOf({ body: SHARED_BODY_STRIP, head: legacyHead })
  // The first rule: head tags only.
  const headOnly = hashOf({ head: legacyHead })
  return [styleStripped, withStyle, beforeSocial, headOnly]
}

/**
 * The date a page keeps: the one it was pinned with, when its content still matches
 * or when it only met a change to the hashing rule. Returns null when the content
 * really changed. The pinner and its test both go through this, so a rule change
 * cannot quietly re-date a page (Ibrahim, #464: the legacy list stripped a tag the
 * pinned hashes had counted, so nothing migrated and only today's date hid it).
 */
export function keptPinnedDate(prev, html) {
  if (!prev || typeof prev.hash !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(prev.date || '')) return null
  if (contentFingerprint(html) === prev.hash) return prev.date
  if (legacyFingerprints(html).includes(prev.hash)) return prev.date
  return null
}

/**
 * The site root has no committed page — the app shell is built by Vite — so its
 * content is the shell's own sources: index.html plus every file under src/.
 * Hashing them means a real app change moves the root's lastmod and a shared
 * head tag does not.
 */
export function shellFingerprint() {
  const files = ['index.html']
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name)
      if (entry.isDirectory()) walk(full)
      else files.push(full)
    }
  }
  try {
    walk('src')
  } catch {}
  const hash = crypto.createHash('sha1')
  for (const file of files.sort()) {
    hash.update(file)
    hash.update('\0')
    hash.update(stripShared(fs.readFileSync(file, 'utf8')))
  }
  return hash.digest('hex')
}
