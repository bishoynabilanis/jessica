#!/usr/bin/env node
/* Do the article pages tell Open Graph the same dates they tell schema.org?
   Every article page carries og:type=article and an Article node with datePublished
   (and, on most, dateModified). Open Graph readers — link previews, some crawlers —
   never look at the JSON-LD, so the same two dates belong in the head as
   article:published_time and article:modified_time. A page with no dateModified must
   not claim one (idea 253).

   OG_DATES_BAD=1 must FAIL (it drops the published_time from the first article page). */
import fs from 'node:fs';
import path from 'node:path';

const BAD = process.env.OG_DATES_BAD;
const ART = 'public/articles';
let fails = 0, n = 0;
function chk(c, m) { n++; if (!c) { fails++; console.log('FAIL: ' + m); } }

const pages = fs.readdirSync(ART, { withFileTypes: true })
  .filter((d) => d.isDirectory()).map((d) => path.join(ART, d.name, 'index.html'))
  .filter((f) => fs.existsSync(f));

let articles = 0, withMod = 0, websites = 0;
const bad = [];
for (const f of pages) {
  let html = fs.readFileSync(f, 'utf8');
  const ogType = (html.match(/<meta property="og:type" content="([^"]+)"/) || [])[1];
  const pub = (html.match(/"datePublished":\s*"([^"]+)"/) || [])[1];
  const mod = (html.match(/"dateModified":\s*"([^"]+)"/) || [])[1];
  const ogPub = (html.match(/<meta property="article:published_time" content="([^"]+)"/) || [])[1];
  const ogMod = (html.match(/<meta property="article:modified_time" content="([^"]+)"/) || [])[1];
  if (ogType !== 'article') {
    websites += 1;
    if (ogPub || ogMod) bad.push(`${f}: a non-article page carries article:* dates`);
    continue;
  }
  articles += 1;
  if (BAD === '1' && articles === 1) html = html.replace(/<meta property="article:published_time"[^>]*>/, '');
  const pubNow = (html.match(/<meta property="article:published_time" content="([^"]+)"/) || [])[1];
  const modNow = (html.match(/<meta property="article:modified_time" content="([^"]+)"/) || [])[1];
  if (!pub) { bad.push(`${f}: an article page has no datePublished`); continue; }
  if (pubNow !== pub) bad.push(`${f}: published_time ${pubNow || 'missing'} vs datePublished ${pub}`);
  if (mod) {
    withMod += 1;
    if (modNow !== mod) bad.push(`${f}: modified_time ${modNow || 'missing'} vs dateModified ${mod}`);
  } else if (modNow) {
    bad.push(`${f}: modified_time ${modNow} on a page with no dateModified`);
  }
}

chk(articles >= 130, `article pages checked (${articles})`);
chk(websites >= 1, `non-article pages checked (${websites})`);
chk(withMod >= 100, `article pages carrying a dateModified (${withMod})`);
chk(bad.length === 0, bad.slice(0, 5).join('; '));

if (fails) { console.log(`og dates FAIL ${fails} of ${n}`); process.exit(1); }
console.log(`og dates: ok (${articles} article pages mirror their JSON-LD dates; ${withMod} carry modified_time; ${websites} non-article pages carry none)`);
