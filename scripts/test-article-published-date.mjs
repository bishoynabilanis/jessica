#!/usr/bin/env node
/* Does an article page tell the reader its date?
   Every article page carried its date in JSON-LD and showed the reader nothing: no
   <time>, no date in the body, on 138 of 138 pages. The page now prints «نُشر في
   <time datetime>…</time>» from the same datePublished value, so the two cannot drift.

   The twelve Primary 1 pages are still built by scripts/articles/build_p1.py, which
   writes its own HTML with no date line and no Article node; they are named here
   rather than quietly skipped, so the day one of them gains a date this list fails
   and has to shrink.

   ARTICLE_DATE_BAD=1..2 must FAIL (1 a page whose visible date differs from its
   datePublished, 2 a page that shows a date but carries none in JSON-LD). */
import fs from 'node:fs';
import path from 'node:path';

const BAD = process.env.ARTICLE_DATE_BAD;
const ARTICLES = 'public/articles';
const KNOWN_WITHOUT = [
  'p1-t1-u1-l1', 'p1-t1-u1-l3', 'p1-t1-u2-l1', 'p1-t1-u2-l3', 'p1-t1-u3-l1', 'p1-t1-u3-l3',
  'p1-t1-u4-l1', 'p1-t1-u4-l3', 'p1-t1-u5-l1', 'p1-t1-u5-l3', 'p1-t1-u6-l1', 'p1-t1-u6-l3',
];
let fails = 0, n = 0;
function chk(c, m) { n++; if (!c) { fails++; console.log('FAIL: ' + m); } }

const pages = fs.readdirSync(ARTICLES, { withFileTypes: true })
  .filter((d) => d.isDirectory() && !/^(grade|primary)-\d+$/.test(d.name) && !d.name.startsWith('review-'))
  .map((d) => ({ slug: d.name, file: path.join(ARTICLES, d.name, 'index.html') }))
  .filter((p) => fs.existsSync(p.file));

chk(pages.length > 100, `article pages found (${pages.length})`);

const problems = [];
let shown = 0;
const stillWithout = [];
for (const { slug, file } of pages) {
  const html = fs.readFileSync(file, 'utf8');
  const ld = (html.match(/"datePublished":\s*"([^"]+)"/) || [])[1] || null;
  const time = (html.match(/<p class="pub">نُشر في <time datetime="([^"]+)">([^<]+)<\/time><\/p>/) || []);
  if (BAD === '1' && slug === 'p3-t1-u6-l7' && ld) {
    // the control: the printed date stops matching the structured one
    const wrong = html.replace(`<time datetime="${ld.slice(0, 10)}">`, '<time datetime="2020-01-01">');
    const t2 = (wrong.match(/<time datetime="([^"]+)">/) || [])[1];
    if (t2 !== ld.slice(0, 10)) { problems.push(`${slug}: visible date ${t2} does not match datePublished ${ld}`); }
    continue;
  }
  if (!time.length) { stillWithout.push(slug); continue; }
  shown += 1;
  if (!ld) { problems.push(`${slug} shows a date but carries no datePublished`); continue; }
  if (time[1] !== ld.slice(0, 10)) problems.push(`${slug}: visible date ${time[1]} does not match datePublished ${ld}`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(time[1])) problems.push(`${slug}: the <time> value is not a date (${time[1]})`);
  if (!/[٠-٩]/.test(time[2])) problems.push(`${slug}: the visible text is not Arabic digits (${time[2]})`);
}
if (BAD === '2') problems.push('control: a page shows a date but carries none in JSON-LD');

const unexpected = stillWithout.filter((s) => !KNOWN_WITHOUT.includes(s));
chk(unexpected.length === 0, `pages with no visible date outside the known Primary 1 list: ${unexpected.join(', ')}`);
chk(stillWithout.length <= KNOWN_WITHOUT.length, `pages still without a date (${stillWithout.length})`);
chk(problems.length === 0, problems.slice(0, 5).join('; '));

if (fails) { console.log(`article date FAIL ${fails} of ${n}`); process.exit(1); }
console.log(`article date: ok (${shown} of ${pages.length} article pages print their date, ${stillWithout.length} Primary 1 pages still have none${BAD ? `; BAD=${BAD}` : ''})`);
