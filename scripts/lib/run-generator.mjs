/**
 * Runs a page generator and re-normalizes the shared head afterwards.
 *
 * The seo-watch tests call the watch/subjects generators to inspect what they
 * write. Those generators emit the page body only: og:locale, og:site_name,
 * manifest, apple-touch-icon, theme-color and the analytics script are added
 * afterwards by scripts/normalize-head.mjs, which `npm run content` runs at the
 * end. A test that regenerates pages and stops there leaves the working tree
 * holding ~240 pages without that head, and a local commit made afterwards
 * would publish them that way. CI throws its tree away, so this only bit local
 * runs, but the tree should look the same after a test as it did before.
 *
 * The generator and the normalize step both run before any assertion, so a
 * failing test still leaves a normalized tree.
 */
import { execFileSync } from 'node:child_process'

export function runGenerator(script) {
  execFileSync('node', [script], { stdio: 'pipe' })
  execFileSync('node', ['scripts/normalize-head.mjs'], { stdio: 'pipe' })
}
