// The sitemap is split by page family. A single 605-URL file carrying video
// entries grew past what a crawler will reliably fetch in one go, and a fetch
// that gives up loses every URL in it, so /sitemap.xml is now an index and the
// URL sets live in one child per family. Every script that needs the URL set
// reads it through here instead of opening public/sitemap.xml itself.
import fs from 'node:fs'

export const BASE = 'https://bishoynabilanis.github.io/jessica'
export const SITEMAP_INDEX = 'public/sitemap.xml'
export const SITEMAP_PAGES = 'public/sitemap-pages.xml'
export const SITEMAP_ARTICLES = 'public/sitemap-articles.xml'
export const SITEMAP_WATCH = 'public/sitemap-watch.xml'
export const SITEMAP_CHILDREN = [SITEMAP_PAGES, SITEMAP_ARTICLES, SITEMAP_WATCH]

const URLSET = '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"'
const URLSET_VIDEO = `${URLSET} xmlns:video="http://www.google.com/schemas/sitemap-video/1.1"`

/**
 * Every child sitemap's XML, joined. Readers that scan for <url> blocks get the
 * whole URL set and never see the index's <sitemap> entries.
 */
export function readSitemapXml(files = SITEMAP_CHILDREN) {
  return files
    .filter((file) => fs.existsSync(file))
    .map((file) => fs.readFileSync(file, 'utf8'))
    .join('\n')
}

/** Every <url> entry across the children, in document order. */
export function readUrlEntries() {
  const out = []
  for (const file of SITEMAP_CHILDREN) {
    if (!fs.existsSync(file)) continue
    const xml = fs.readFileSync(file, 'utf8')
    for (const m of xml.matchAll(/<url>([\s\S]*?)<\/url>/g)) {
      const loc = (/<loc>([^<]+)<\/loc>/.exec(m[1]) || [])[1] || ''
      const lastmod = (/<lastmod>([^<]+)<\/lastmod>/.exec(m[1]) || [])[1] || null
      out.push({ file, body: m[1], loc, lastmod })
    }
  }
  return out
}

/** A urlset document for one child. `withVideo` adds the video namespace. */
export function urlsetDocument(blocks, { withVideo = false } = {}) {
  return `<?xml version="1.0" encoding="UTF-8"?>
${withVideo ? URLSET_VIDEO : URLSET}>
${blocks.map((block) => `  ${block}\n`).join('')}</urlset>
`
}

/** The newest lastmod in a child, or null when it carries none. */
export function childLastmod(file) {
  if (!fs.existsSync(file)) return null
  let best = null
  for (const m of fs.readFileSync(file, 'utf8').matchAll(/<lastmod>([^<]+)<\/lastmod>/g)) {
    if (!best || m[1] > best) best = m[1]
  }
  return best
}

/**
 * Writes /sitemap.xml as a sitemap index over the children that exist. Called
 * after the children are written, so it always describes what is on disk.
 */
export function writeSitemapIndex() {
  const children = SITEMAP_CHILDREN.filter((file) => fs.existsSync(file))
  const blocks = children.map((file) => {
    const lastmod = childLastmod(file)
    const loc = `${BASE}/${file.replace(/^public\//, '')}`
    return `<sitemap>
    <loc>${loc}</loc>${lastmod ? `\n    <lastmod>${lastmod}</lastmod>` : ''}
  </sitemap>`
  })
  fs.writeFileSync(
    SITEMAP_INDEX,
    `<?xml version="1.0" encoding="UTF-8"?>
<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${blocks.map((block) => `  ${block}\n`).join('')}</sitemapindex>
`,
  )
  return children.length
}
