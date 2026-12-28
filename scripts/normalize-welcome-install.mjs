/**
 * Puts one "install the app" link in the footer of every /welcome/ page.
 *
 * Those pages are where search traffic lands — "تحميل كتاب إنجليزي أولى ابتدائي
 * الترم الأول" and its siblings — and 201 of the 245 had no path to the app at
 * all, while the same page offered a PDF download. The lesson and article pages
 * got the same link in #408; these are the pages it never reached.
 *
 * Their footers are written by ten different generators (generate-subjects,
 * generate-topics, generate-topics-en, generate-guides, generate-quiz,
 * generate-faq, generate-features, generate-seasonal, generate-install,
 * generate-html-sitemap) with slightly different link lists, so the link is
 * appended here, in each page's own footer and language, rather than ten times
 * in ten templates. A page that already links the install page is left alone.
 *
 * Idempotent: a second run rewrites nothing.
 */
import fs from 'node:fs'
import path from 'node:path'

const ROOT = 'public/welcome'
const LABEL = { ar: 'ثبّت جيسيكا', en: 'Install Jessica' }

function pages(dir) {
  const out = []
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) out.push(...pages(full))
    else if (entry.name === 'index.html') out.push(full)
  }
  return out
}

const FOOTER_RE = /<footer>[\s\S]*?<\/footer>/
let checked = 0
let added = 0
let already = 0
let skipped = 0

for (const file of pages(ROOT)) {
  const html = fs.readFileSync(file, 'utf8')
  if (!FOOTER_RE.test(html)) {
    skipped += 1
    continue
  }
  checked += 1
  // The install pages are the destination; they do not link to themselves.
  const dir = path.dirname(file)
  if (dir === path.join(ROOT, 'install') || dir === path.join(ROOT, 'en/install')) {
    skipped += 1
    continue
  }
  const footer = FOOTER_RE.exec(html)[0]
  const depthForLang = path.relative(ROOT, path.dirname(file)).split(path.sep).filter(Boolean).length
  const langForCheck = /<html[^>]+lang=["']en["']/i.test(html) ? 'en' : 'ar'
  const trim = (p) => p.replace(/[\\/]+$/, '')
  const ownInstall = trim(path.join(ROOT, langForCheck === 'en' ? 'en/install' : 'install'))
  // A link counts only when it lands on this page's own-language install page:
  // an English page pointing at the Arabic one leaves the reader stranded.
  const linksHere = [...html.matchAll(/href="([^"]*install\/)"/g)].map((m) =>
    trim(path.normalize(path.join(path.dirname(file), m[1]))),
  )
  if (linksHere.some((target) => target === ownInstall)) {
    already += 1
    continue
  }
  const cut = footer.lastIndexOf('</span>')
  if (cut === -1) {
    skipped += 1
    continue
  }
  const depth = depthForLang
  const lang = langForCheck
  // The English pages have their own install page under /welcome/en/, so the
  // label and the target have to agree: "Install Jessica" must not land on the
  // Arabic page, which has no way back to the English one.
  const up = '../'.repeat(lang === 'en' ? depth - 1 : depth)
  const link = ` · <a href="${up}install/">${LABEL[lang]}</a>`
  const next = html.replace(footer, `${footer.slice(0, cut)}${link}${footer.slice(cut)}`)
  if (next === html) {
    skipped += 1
    continue
  }
  fs.writeFileSync(file, next)
  added += 1
}

console.log(`welcome install link: ${checked} footer(s) checked — ${added} added, ${already} already there, ${skipped} skipped`)
