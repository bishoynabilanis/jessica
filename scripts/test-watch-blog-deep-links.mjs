/**
 * The blog line on a /watch/ page promises "the same explanation, written".
 * It must point at that lesson's own article when one exists, and at the blog
 * home when it does not — never at a post that is missing, shared or invented.
 *
 * Fails when: a mapped id is not a published video row; a mapped URL is not a
 * blog post URL; two lessons claim the same post; a page with a mapped article
 * still links the home; a page without one links a post; a page that suppresses
 * the line (hideBlogLink) carries it anyway; or the label drifted.
 */
import fs from 'node:fs'
import { VIDEOS } from './watch-videos-data.mjs'
import { BLOG_POST_BY_VIDEO } from './watch-blog-posts.mjs'
import { VERIFIED_BLOG_POSTS } from './blog-posts-verified.mjs'

const HOME = 'https://jessica-edu-eg.blogspot.com/'
const LABEL = 'المدونة: نفس الشرح مكتوب'
const POST = /^https:\/\/jessica-edu-eg\.blogspot\.com\/\d{4}\/\d{2}\/[A-Za-z0-9_-]+\.html$/
const problems = []
const byId = new Map(VIDEOS.map((v) => [v.id, v]))

const seen = new Map()
for (const [id, url] of Object.entries(BLOG_POST_BY_VIDEO)) {
  if (!byId.has(id)) problems.push(`${id}: not a video row in watch-videos-data.mjs`)
  if (!POST.test(url)) problems.push(`${id}: ${url} is not a blog post URL`)
  if (!VERIFIED_BLOG_POSTS.includes(url)) problems.push(`${id}: ${url} is not in the verified post list`)
  if (seen.has(url)) problems.push(`${id}: shares ${url} with ${seen.get(url)}`)
  seen.set(url, id)
}

let deep = 0
let home = 0
let hidden = 0
for (const v of VIDEOS) {
  const file = `public/watch/${v.id}/index.html`
  if (!fs.existsSync(file)) { problems.push(`${v.id}: page is missing`); continue }
  const html = fs.readFileSync(file, 'utf8')
  const line = new RegExp(`<a href="(https://jessica-edu-eg\\.blogspot\\.com[^"]*)">${LABEL}</a>`).exec(html)
  const wanted = BLOG_POST_BY_VIDEO[v.id] ?? HOME
  if (v.hideBlogLink) {
    hidden++
    if (line) problems.push(`${v.id}: hideBlogLink is set but the blog line is there`)
    continue
  }
  if (!line) { problems.push(`${v.id}: no blog line`); continue }
  if (line[1] !== wanted) problems.push(`${v.id}: links ${line[1]}, expected ${wanted}`)
  else if (wanted === HOME) home++
  else deep++
}

if (problems.length) {
  console.error('watch blog deep links: ' + problems.length + ' problem(s)')
  for (const p of problems.slice(0, 20)) console.error('  - ' + p)
  process.exit(1)
}
console.log(
  `watch blog deep links: ok (${deep} page(s) link their own article, ${home} keep the blog home, ${hidden} suppress the line, ${Object.keys(BLOG_POST_BY_VIDEO).length} mapped)`
)
