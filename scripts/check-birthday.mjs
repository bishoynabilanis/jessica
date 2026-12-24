#!/usr/bin/env node
/**
 * Birthday card page privacy + spec checks. Usage: check-birthday.mjs [PAGE TPL FONTS_DIR SITEMAP]
 * Defaults: public/birthday/index.html bday/card.tpl.html public/birthday/fonts public/sitemap.xml
 * Exit 1 with one line per problem; prints 'birthday: no problems found' on success.
 *
 * The page makes a kids-adjacent image from a first name, so the bar is: nothing
 * leaves the device, nothing is stored, and no field asks more than the name.
 */
import { readFileSync, existsSync } from 'node:fs'
import { readSitemapXml } from './sitemap-files.mjs'
import vm from 'node:vm'

const [pagePath, tplPath, fontsDir, sitemapPath] = process.argv.slice(2).length === 4
  ? process.argv.slice(2)
  : ['public/birthday/index.html', 'bday/card.tpl.html', 'public/birthday/fonts', 'public/sitemap.xml']
const P = []
const h = readFileSync(pagePath, 'utf8')

// 1. Template: the page's <template id="card-tpl"> must match bday/card.tpl.html verbatim.
const pageTpl = h.match(/<template id="card-tpl">\n([\s\S]*?)\n<\/template>/)
const fileTpl = readFileSync(tplPath, 'utf8').match(/<template id="card-tpl">\n([\s\S]*?)\n<\/template>/)
if (!pageTpl) P.push('page: card-tpl template missing')
if (!fileTpl) P.push('bday/card.tpl.html: card-tpl template missing')
if (pageTpl && fileTpl && pageTpl[1] !== fileTpl[1]) P.push('card template in page differs from bday/card.tpl.html')

// 2. Privacy: nothing leaves the device, nothing is stored, no form submits.
const fontHosts = ['googleapis', 'gstatic'].map(host => 'fonts.' + host + '.com')
for (const bad of ['fetch(', 'XMLHttpRequest', 'sendBeacon', 'localStorage', 'sessionStorage', 'indexedDB', 'document.cookie', '<form', ...fontHosts, 'sub_confirmation'])
  if (h.includes(bad)) P.push('page contains banned reference: ' + bad)
if (/\.(png|jpg|jpeg|gif|webp|mp4)"?\s*(?:src|href)=/.test(h)) P.push('page references a remote media asset')

// 3. No field beyond the first name: text input only, no checkbox/date/number/hidden fields (open to kids, no adult gate).
for (const m of h.matchAll(/<input[^>]*type="([a-z]+)"[^>]*>/gi))
  if (m[1].toLowerCase() !== 'text') P.push('unexpected input type: ' + m[1])
for (const bad of ['تاريخ الميلاد', 'السن', 'عمرك', 'الصف ال'])
  if (h.includes(bad)) P.push('page asks more than the first name: ' + bad)

// 4. External URLs: only the app, the YouTube channel and the Facebook page.
const ALLOWED = ['https://bishoynabilanis.github.io/jessica', 'https://www.youtube.com/@JessicaEduEG', 'https://www.facebook.com/people/']
for (const m of h.matchAll(/(?:href|src|content)="(https?:\/\/[^"]+)"/g))
  if (!ALLOWED.some((a) => m[1].startsWith(a))) P.push('external URL not on the allowlist: ' + m[1])

// 5. og + canonical.
if (!h.includes('<title>كارت تهنئة بعيد ميلاد من جيسيكا</title>')) P.push('<title> wrong or missing')
if (!h.includes('<meta property="og:title" content="كارت تهنئة بعيد ميلاد من جيسيكا">')) P.push('og:title wrong or missing')
if (!h.includes('<link rel="canonical" href="https://bishoynabilanis.github.io/jessica/birthday/">')) P.push('canonical wrong or missing')
if (!h.includes('<meta property="og:image" content="https://bishoynabilanis.github.io/jessica/og.jpg">')) P.push('og:image wrong or missing')
if (!h.includes('name="description"')) P.push('meta description missing')

// 6. Name gate: button starts disabled and only a typed name enables it; no adult-only restriction.
if (!/<button[^>]*id="go"[^>]*disabled>/.test(h)) P.push('make-card button does not start disabled')
if (!h.includes("goBtn.disabled = !nameEl.value.trim()")) P.push('name input does not gate the button')
if (/ولي الأمر|بالغ/.test(h)) P.push('page carries an adult-only restriction')

// 7. Name validation: run the page's own CHECK block against good and bad names.
const block = h.match(/\/\*CHECK-BEGIN\*\/([\s\S]*?)\/\*CHECK-END\*\//)
if (!block) P.push('CHECK block missing from page script')
else {
  const sandbox = {}
  vm.createContext(sandbox)
  try { vm.runInContext(block[1], sandbox) } catch (e) { P.push('CHECK block does not run: ' + e.message) }
  if (typeof sandbox.validName === 'function') {
    const good = ['مريم', 'Mary', 'مريم Mary', 'Mary مريم', 'مريم أحمد', 'مُرْيَم', 'A', 'ع'.repeat(20)]
    const bad = ['', 'مريم2', '2مريم', 'Mary2', '123', 'مريم!', 'م🙂', 'مريم  أحمد', ' مريم', 'مريم ', 'مريم.com', 'http://x', 'ع'.repeat(21), 'सितारा']
    for (const s of good) if (!sandbox.validName(s)) P.push('validName rejects a good name: ' + JSON.stringify(s))
    for (const s of bad) if (sandbox.validName(s)) P.push('validName accepts a bad name: ' + JSON.stringify(s))
  } else P.push('validName missing from CHECK block')
}

// 8. Fonts: every @font-face src is a local file that exists in the fonts dir.
let fontCount = 0
for (const m of h.matchAll(/src:url\(\.\/fonts\/([A-Za-z0-9.-]+)\)/g)) {
  fontCount++
  if (!existsSync(`${fontsDir}/${m[1]}`)) P.push('font file missing: ' + m[1])
}
if (fontCount < 2) P.push('no local @font-face fonts wired')
if (/src:url\((?!\.\/fonts\/)/.test(h.replace(/\n/g, ''))) P.push('@font-face src outside ./fonts/')

// 9. Sitemap includes the page.
// The URL set is split across child sitemaps; read them all.
const sm = sitemapPath === 'public/sitemap.xml'
  ? readSitemapXml()
  : readFileSync(sitemapPath, 'utf8')
if (!sm.includes('<loc>https://bishoynabilanis.github.io/jessica/birthday/</loc>')) P.push('sitemap.xml missing /birthday/ entry')

if (P.length) { console.error(P.join('\n')); process.exit(1) }
console.log('birthday: no problems found')
