/**
 * Rewrites scripts/welcome-subject-pages.json from the tree.
 *
 * generate-seo.mjs refuses to finish when a listed subject page is missing or a
 * subject page on disk is not listed, and it can only protect pages it knows
 * about. Adding or removing a subject therefore means updating the list in the
 * same change: run this script and commit the result.
 */
import fs from 'node:fs'
import path from 'node:path'

const OUT_ROOT = 'public/welcome/grades'
const LIST = 'scripts/welcome-subject-pages.json'

const pages = []
for (const grade of fs.readdirSync(OUT_ROOT, { withFileTypes: true })) {
  if (!grade.isDirectory()) continue
  const gradeDir = path.join(OUT_ROOT, grade.name)
  for (const subject of fs.readdirSync(gradeDir, { withFileTypes: true })) {
    if (!subject.isDirectory()) continue
    const file = path.join(gradeDir, subject.name, 'index.html')
    if (fs.existsSync(file)) pages.push(file)
  }
}
pages.sort()
fs.writeFileSync(LIST, `${JSON.stringify(pages, null, 1)}\n`)
console.log(`subject pages: ${pages.length} listed in ${LIST}`)
