#!/usr/bin/env node
/* Does the site's root link to the section it exists to feed?

   The app shell is the strongest page on the site and the only one a visitor lands on
   by default, and it linked /articles/, /watch/, /watch/grammar/ and every grade's book
   pages - but /learn/ appeared nowhere in index.html, not even in the <noscript> list a
   crawler reads without running the app (idea 268). Google's link guidance: it uses
   links to find pages and as a relevance signal, and it can only crawl an <a> with an
   href.

   The check is on the static HTML, not on what the app renders: the shell is what a
   crawler gets before any JavaScript runs.

   ROOT_LINKS_BAD=1 must FAIL (it removes the /learn/ line).

   The blog is the site's written arm and 355 of 619 pages already link it, but the shell
   and the 404 page did not (idea 296). Both are static files served as-is, so both are
   checked here, on the bytes a crawler gets. BLOG_LINKS_BAD=1 must FAIL (it removes the
   blog line from both). */
import fs from 'node:fs'

const BAD = process.env.ROOT_LINKS_BAD === '1'
const html = fs.readFileSync('index.html', 'utf8')

let fails = 0, n = 0
const chk = (c, m) => { n++; if (!c) { fails++; console.log('FAIL: ' + m) } }

const noscript = (html.match(/<noscript>([\s\S]*?)<\/noscript>/) || [])[1] || ''
const page = BAD ? html.replace(/<li><a href="\.\/learn\/"[^>]*>[^<]*<\/a><\/li>\n?/, '') : html
const staticList = (page.match(/<noscript>([\s\S]*?)<\/noscript>/) || [])[1] || ''

chk(noscript.length > 0, 'the shell still carries its no-JavaScript list')
for (const [href, what] of [['./learn/', 'the /learn/ hub'], ['./watch/', 'the video hub'], ['./articles/', 'the written articles'], ['./welcome/', 'the about pages']]) {
  chk(staticList.includes(`href="${href}"`), `the root's static HTML links ${what} (${href})`)
}
// A crawler needs a real anchor with an href, not a script-driven route.
chk(/<a [^>]*href="\.\/learn\/"/.test(page), 'the /learn/ link is an <a> with an href')

// The blog link, on both static pages that lacked it (idea 296).
const BLOG = 'https://jessica-edu-eg.blogspot.com/'
const blogBad = process.env.BLOG_LINKS_BAD === '1'
const drop = (src) => src.replace(/<li><a href="https:\/\/jessica-edu-eg\.blogspot\.com\/"[^>]*>[^<]*<\/a><\/li>\n?/, '')
const shellBlog = blogBad ? drop(staticList) : staticList
const notFound = fs.readFileSync('public/404.html', 'utf8')
const notFoundBlog = blogBad ? drop(notFound) : notFound
chk(shellBlog.includes(`href="${BLOG}"`), 'the root shell links the blog')
chk(/<a [^>]*href="https:\/\/jessica-edu-eg\.blogspot\.com\/"/.test(notFoundBlog), 'the 404 page links the blog as an <a> with an href')

if (fails) { console.log(`root links FAIL ${fails} of ${n}`); process.exit(1) }
console.log(`root links: ok (${n} checks, the static shell reaches /learn/, /watch/, /articles/ and /welcome/)`)
