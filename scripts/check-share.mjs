// Every public welcome page a parent can land on must carry a share control
// (navigator.share / shareApp / a wa.me share link). Rule 132: this check has
// its own deliberate failure - run with SHARE_CHECK_BREAK=<relative file> to
// strip share controls from one page in memory and watch the check fail.
import fs from 'node:fs'
import path from 'node:path'

const ROOTS = [
  'public/welcome/index.html',
  'public/welcome/en/index.html',
  'public/welcome/install/index.html',
  'public/welcome/en/install/index.html',
  'public/welcome/bank/index.html',
  'public/welcome/en/bank/index.html',
  'public/welcome/focus/index.html',
  'public/welcome/en/focus/index.html',
  'public/welcome/quiz/index.html',
  'public/welcome/en/quiz/index.html',
  'public/welcome/features/index.html',
  'public/welcome/en/features/index.html',
  'public/welcome/topics/index.html',
  'public/welcome/en/topics/index.html',
  'public/welcome/guides/index.html',
  'public/welcome/grades/index.html',
  'public/welcome/sitemap/index.html',
  'public/welcome/en/sitemap/index.html',
]
for (const dir of ['public/welcome/topics', 'public/welcome/en/topics', 'public/welcome/guides', 'public/welcome/en/guides', 'public/welcome/quiz']) {
  if (!fs.existsSync(dir)) continue
  for (const entry of fs.readdirSync(dir)) {
    const file = path.join(dir, entry, 'index.html')
    if (fs.existsSync(file)) ROOTS.push(file)
  }
}
for (const dir of ['public/welcome/features', 'public/welcome/en/features']) {
  if (!fs.existsSync(dir)) continue
  for (const entry of fs.readdirSync(dir)) {
    const file = path.join(dir, entry, 'index.html')
    if (fs.existsSync(file)) ROOTS.push(file)
  }
}

const NEEDLE = /wa\.me\/\?text=|navigator\.share|shareApp\s*\(/
const breakFile = process.env.SHARE_CHECK_BREAK
let failed = 0
for (const file of ROOTS) {
  let html = fs.readFileSync(file, 'utf8')
  if (breakFile && file === breakFile) {
    html = html.replace(/wa\.me\/\?text=/g, 'about:blank').replace(/navigator\.share/g, 'false').replace(/shareApp\s*\(/g, 'noop(')
  }
  const ok = NEEDLE.test(html)
  if (!ok) failed++
  console.log(`${ok ? 'PASS' : 'FAIL'} ${file}`)
}
// Article pages carry both share routes next to the print button (sample per band).
// Primary 1 pages come from build_p1.py, which writes its own CTA outside the
// content chain: they are checked for the WhatsApp link only until that
// generator gets the same Facebook route.
const ARTICLE_SAMPLES = [
  'public/articles/p1-t1-u1-l1/index.html',
  'public/articles/p2-t1-u1-l1/index.html',
  'public/articles/p3-t1-u1-l1/index.html',
]
for (const file of ARTICLE_SAMPLES) {
  let html = fs.readFileSync(file, 'utf8')
  if (breakFile && file === breakFile) {
    html = html.replace(/wa\.me\/\?text=/g, 'about:blank')
  }
  const primary = file.includes('/p1-')
  const ok = /class="share"/.test(html) && /wa\.me\/\?text=[^"\s]+/.test(html) &&
    (primary || /facebook\.com\/sharer\/sharer\.php\?u=[^"\s]+/.test(html))
  if (!ok) failed++
  console.log(`${ok ? 'PASS' : 'FAIL'} ${file}`)
}
// Watch lesson pages carry both share routes next to each other.
for (const file of ['public/watch/pr2-t1-u2-l3/index.html', 'public/watch/p1-t1-u1-l1/index.html']) {
  if (!fs.existsSync(file)) continue
  const html = fs.readFileSync(file, 'utf8')
  const ok = /wa\.me\/\?text=[^"\s]+/.test(html) &&
    /facebook\.com\/sharer\/sharer\.php\?u=[^"\s]+/.test(html)
  if (!ok) failed++
  console.log(`${ok ? 'PASS' : 'FAIL'} ${file}`)
}

if (failed) {
  console.error(`${failed} page(s) missing a share control`)
  process.exit(1)
}
console.log(`share check: ${ROOTS.length + ARTICLE_SAMPLES.length} pages OK`)
