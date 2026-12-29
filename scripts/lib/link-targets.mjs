/**
 * Resolve a relative href against the page that links it, and prove the target exists on disk.
 *
 * A presence-only check passes on `href="../articles/"` from
 * `public/welcome/en/index.html` even though that resolves to
 * `public/welcome/articles/`, which does not exist: the Arabic page one level up
 * uses the same text and works. The href has to be resolved against the page's
 * own path, not just found in the markup.
 */
import assert from 'node:assert/strict'
import { existsSync, readFileSync, statSync } from 'node:fs'
import { dirname, join, normalize, sep } from 'node:path'

const SITE_ROOT = 'public'

/** The file a local relative href points at, or null for an anchor, an external URL or the app root. */
export function linkTarget(pageFile, href) {
  if (!href) return null
  if (href.startsWith('#') || href.startsWith('//')) return null
  if (/^[a-z][a-z0-9+.-]*:/i.test(href)) return null
  const clean = href.split('#')[0].split('?')[0]
  if (!clean) return null
  // normalize() keeps a trailing slash, so compare the bare path.
  const resolved = normalize(join(dirname(pageFile), clean))
  const target = resolved.replace(/[\\/]+$/, '')
  // `../` and `../../` from these pages point at the app root, which is served
  // by the repository's index.html and not by a file inside public/.
  if (target === SITE_ROOT || target === '.' || !target.startsWith(SITE_ROOT + sep)) return null
  const isDir = clean.endsWith('/') || (existsSync(target) && statSync(target).isDirectory())
  return isDir ? join(target, 'index.html') : target
}

/** Assert the href resolves to a file that exists. Returns that file. */
export function assertHrefResolves(pageFile, href, label) {
  const target = linkTarget(pageFile, href)
  assert.ok(target, `${pageFile}: the ${label} link ${href} is not a local link under ${SITE_ROOT}/`)
  assert.ok(
    existsSync(target),
    `${pageFile} links the ${label} at ${href}, which resolves to ${target} — that file does not exist`,
  )
  return target
}

/** Assert every local relative href on the page resolves to a file that exists. */
export function assertPageLinksResolve(pageFile) {
  const html = readFileSync(pageFile, 'utf8')
  const hrefs = [...html.matchAll(/href="([^"]*)"/g)].map((m) => m[1])
  const missing = []
  let checked = 0
  for (const href of new Set(hrefs)) {
    const target = linkTarget(pageFile, href)
    if (!target) continue
    checked += 1
    if (!existsSync(target)) missing.push(`${href} -> ${target}`)
  }
  assert.deepEqual(
    missing,
    [],
    `${pageFile} has ${missing.length} link(s) that resolve to a missing file: ${missing.join(', ')}`,
  )
  return checked
}
