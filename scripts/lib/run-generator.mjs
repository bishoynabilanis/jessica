/**
 * Runs a page generator and then the pipeline tail that makes its output match
 * what the site actually publishes.
 *
 * The seo-watch and review tests call the watch and subjects generators to
 * inspect what they write. Those generators emit the page body only. Everything
 * that `npm run content` adds afterwards is missing from a bare run:
 *
 *   normalize-head.mjs            og:locale, og:site_name, manifest,
 *                                 apple-touch-icon, theme-color, analytics
 *   normalize-welcome-install.mjs the Install Jessica footer link
 *   normalize-welcome-feed.mjs    the RSS alternate link
 *   generate-sitemap-lastmod.mjs  the sitemap dates
 *   add-org-sameas.mjs            publisher/author sameAs
 *
 * A local run that stopped after the generator left ~200-300 pages different
 * from the committed ones, and a commit made afterwards would have published
 * them that way. CI throws its tree away, so only local runs were affected,
 * but a test should leave the tree as it found it.
 *
 * The tail runs in a finally block: if the generator throws, the tree is still
 * brought back to the published shape before the test reports the failure.
 */
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'

const TAIL = [
  'scripts/normalize-head.mjs',
  'scripts/normalize-welcome-install.mjs',
  'scripts/normalize-welcome-feed.mjs',
  'scripts/generate-sitemap-lastmod.mjs',
  'scripts/add-org-sameas.mjs',
]

// Sitemaps are derived from git history: generate-sitemap-lastmod reads each
// page's last commit date, so a shallow checkout recomputes different dates and
// a run there would leave the tree dirty for reasons that have nothing to do
// with the generator. Snapshot them and put them back.
const SITEMAPS = [
  'public/sitemap.xml',
  'public/sitemap-pages.xml',
  'public/sitemap-articles.xml',
  'public/sitemap-watch.xml',
  'scripts/sitemap-lastmod.json',
]

function snapshot() {
  const held = new Map()
  for (const file of SITEMAPS) if (existsSync(file)) held.set(file, readFileSync(file))
  return held
}

// One snapshot per process: a test that generates twice must restore the state
// it found at the start, not the state left by its own first run.
let held = null

export function runGenerator(script) {
  if (!held) {
    held = snapshot()
    // Restore on exit, not right after the tail: the tests read the sitemap the
    // generator just wrote, and some of them assert on it. The handler still
    // runs when a test throws, so a failing run leaves the tree clean too.
    process.once('exit', () => {
      for (const [file, bytes] of held) {
        try {
          writeFileSync(file, bytes)
        } catch {}
      }
    })
  }
  try {
    execFileSync('node', [script], { stdio: 'pipe' })
  } finally {
    for (const step of TAIL) execFileSync('node', [step], { stdio: 'pipe' })
  }
}
