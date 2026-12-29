#!/usr/bin/env node
/* Does /watch/ list every lesson page the site actually has?
   The index is the way a pupil finds a lesson, and it quietly skipped one: the
   supplementary «التوازن الرقمي» video had its own page and its own sitemap entry
   but never appeared in the grade-8 section, because the index dropped every
   video flagged as an extra (idea 257).

   This compares the two sets both ways: every lesson page on disk must be linked
   from /watch/, and every link must land on a real page. A redirect page — one
   that only forwards to a lesson's new slug — is not a lesson and is skipped.

   WATCH_INDEX_BAD=1 must FAIL (it drops the last lesson link from the index). */
import fs from 'node:fs';
import path from 'node:path';

const BAD = process.env.WATCH_INDEX_BAD;
const WATCH = 'public/watch';
let fails = 0, n = 0;
function chk(c, m) { n++; if (!c) { fails++; console.log('FAIL: ' + m); } }

let hub = fs.readFileSync(path.join(WATCH, 'index.html'), 'utf8');
if (BAD === '1') hub = hub.replace('./pr2-extra-digital-balance/', './pr2-extra-digital-balance-gone/');

const linked = [];
for (const m of hub.matchAll(/href="\.\/([a-z0-9-]+)\/"/g)) linked.push(m[1]);
const seen = new Set();
const duplicates = linked.filter((s) => (seen.has(s) ? true : (seen.add(s), false)));

const pages = fs.readdirSync(WATCH, { withFileTypes: true })
  .filter((d) => d.isDirectory() && d.name !== 'grammar')
  .map((d) => d.name)
  .filter((slug) => fs.existsSync(path.join(WATCH, slug, 'index.html')));

const redirects = [];
const real = [];
for (const slug of pages) {
  const html = fs.readFileSync(path.join(WATCH, slug, 'index.html'), 'utf8');
  if (/http-equiv=["']refresh["']/i.test(html)) redirects.push(slug);
  else real.push(slug);
}

const missing = real.filter((s) => !seen.has(s));
/* ./grammar/ is the grammar hub, not a lesson page. */
const dangling = linked.filter((s) => s !== 'grammar' && !real.includes(s) && !redirects.includes(s));

chk(real.length >= 190, `lesson pages on disk (${real.length})`);
chk(redirects.length >= 1, `redirect pages skipped (${redirects.length})`);
chk(duplicates.length === 0, `lessons linked twice: ${duplicates.slice(0, 5).join(', ')}`);
chk(missing.length === 0, `lesson pages missing from /watch/: ${missing.slice(0, 5).join(', ')}${missing.length > 5 ? ' …' : ''}`);
chk(dangling.length === 0, `links with no page: ${dangling.slice(0, 5).join(', ')}`);
chk(seen.has('pr2-extra-digital-balance'), 'the supplementary grade-8 lesson is listed');

if (fails) { console.log(`watch index links FAIL ${fails} of ${n}`); process.exit(1); }
console.log(`watch index links: ok (${real.length} lesson pages, ${redirects.length} redirect page(s) skipped, every one linked once)`);
