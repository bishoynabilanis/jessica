#!/usr/bin/env node
/* Does every lesson link on an article hub carry the lesson's date?
   The grade hubs, the Primary 1 hub and the «أحدث المقالات» block on /articles/ all
   link straight into lessons. The date beside each link is read back from that
   lesson's own page — the same datePublished the article declares — so a hub can
   never advertise a date its article does not.

   The hrefs on a hub are relative ('../p3-t1-u1-l1/'), so the slug is the last path
   segment; a link that does not resolve to an article page (a review page, the watch
   hub, a welcome page) is not a lesson link and is not checked.

   HUB_DATES_BAD=1..2 must FAIL (1 a hub lesson link with no date, 2 a hub date that
   differs from that lesson's datePublished). */
import fs from 'node:fs';
import path from 'node:path';

const BAD = process.env.HUB_DATES_BAD;
const ART = 'public/articles';
const MIN_STAMPS = 124; // 134 lesson links carry a date today; this is the floor
let fails = 0, n = 0;
function chk(c, m) { n++; if (!c) { fails++; console.log('FAIL: ' + m); } }

const pages = fs.readdirSync(ART, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name);
const dated = new Map();
for (const slug of pages) {
  const f = path.join(ART, slug, 'index.html');
  if (!fs.existsSync(f)) continue;
  const m = (fs.readFileSync(f, 'utf8').match(/"datePublished"\s*:\s*"([^"]+)"/) || [])[1];
  if (m) dated.set(slug, m.slice(0, 10));
}
chk(dated.size >= 130, `article pages with a datePublished (${dated.size})`);

const hubs = ['index.html', 'primary-1/index.html']
  .map((p) => path.join(ART, p))
  .concat(fs.readdirSync(ART).filter((d) => /^grade-\d+$/.test(d)).map((d) => path.join(ART, d, 'index.html')))
  .filter((f) => fs.existsSync(f));
chk(hubs.length >= 7, `hub pages found (${hubs.length})`);

let stamped = 0;
const missing = [], wrong = [], plainRows = [];
for (const hub of hubs) {
  const html = fs.readFileSync(hub, 'utf8');
  for (const row of html.split('<li').slice(1)) {
    const href = (row.match(/href="([^"]+)"/) || [])[1];
    if (!href) continue;
    const slug = href.replace(/\/$/, '').split('/').pop();
    if (!dated.has(slug)) continue; // not a lesson link
    /* Every hub row takes the shared row layout: a link row without class="hub-row"
       fell back to a plain <li> and the date sat glued to the title (grade-9, Yasser
       on #448). */
    if (!/^ class="hub-row"/.test(row)) plainRows.push(`${path.basename(path.dirname(hub))}/${slug}`);
    const time = (row.match(/<time datetime="([^"]+)">([^<]+)<\/time>/) || []);
    if (!time.length) { missing.push(`${path.basename(path.dirname(hub))}/${slug}`); continue; }
    stamped += 1;
    if (time[1] !== dated.get(slug)) wrong.push(`${path.basename(path.dirname(hub))}/${slug}: hub says ${time[1]}, article says ${dated.get(slug)}`);
    if (!/[\u0660-\u0669]/.test(time[2])) wrong.push(`${path.basename(path.dirname(hub))}/${slug}: the visible date is not in Arabic digits (${time[2]})`);
  }
}

if (BAD === '1') missing.push('control: a link nobody dated');
if (BAD === '2' && dated.size) {
  const [slug, iso] = [...dated.entries()][0];
  wrong.push(`control: ${slug} hub says 2020-01-01, article says ${iso}`);
}

/* «أحدث المقالات» says newest first. It used to be ordered by dateModified while it
   printed datePublished, so the list read 7 December, then 28 December (Ibrahim,
   #448). The order must follow the date the reader sees. */
const latest = (fs.readFileSync(path.join(ART, 'index.html'), 'utf8').match(/<section id="latest"[\s\S]*?<\/section>/) || [''])[0];
const shown = [...latest.matchAll(/<time datetime="([^"]+)">/g)].map((m) => m[1]);
chk(shown.length > 1, `latest-articles block found with dated rows (${shown.length})`);
const outOfOrder = shown.filter((iso, i) => i > 0 && iso > shown[i - 1]);
chk(outOfOrder.length === 0, `latest articles are newest first (out of order at ${outOfOrder[0] || '—'}: ${shown.slice(0, 4).join(', ')})`);

/* A page that uses the row class must also carry its rule: /articles/ had 21
   hub-row rows and no li.hub-row{} in its own style, because the CSS was added only
   when the page's own item list had a video (Ibrahim on 3a42b836). */
/* Widened to every page under public/, not only the seven article hubs (Yasser on
   #448): any page that adopts the row class must bring its rule with it. */
const publicPages = [];
(function walk(dir) {
  for (const d of fs.readdirSync(dir, { withFileTypes: true })) {
    const f = path.join(dir, d.name);
    if (d.isDirectory()) walk(f);
    else if (d.name.endsWith('.html')) publicPages.push(f);
  }
})('public');
const noCss = publicPages.filter((f) => {
  const html = fs.readFileSync(f, 'utf8');
  return html.includes('class="hub-row"') && !html.includes('li.hub-row{');
}).map((f) => f.replace(/\\/g, '/'));
chk(noCss.length === 0, `pages with hub-row rows but no li.hub-row rule: ${noCss.join(', ')}`);

/* «أحدث مقال في كل صف» is one row per grade, so it cannot be checked for order; it is
   checked for the date it must show: the newest datePublished inside that grade's own
   hub. It once picked on dateModified and printed datePublished, so the grade-9 row
   said 7 December while the hub below it listed 19 December articles (Yasser). */
const perGrade = (fs.readFileSync(path.join(ART, 'index.html'), 'utf8').match(/<section id="per-grade"[\s\S]*?<\/section>/) || [''])[0];
const gradeRows = [...perGrade.matchAll(/<li class="hub-row"><a href="([a-z0-9-]+)\/">[\s\S]*?<time datetime="([^"]+)"[\s\S]*?href="(grade-\d+)\//g)]
  .map((m) => ({ slug: m[1], date: m[2], hub: m[3] }));
chk(gradeRows.length >= 5, `per-grade rows found (${gradeRows.length})`);
const staleGradeRows = [];
for (const row of gradeRows) {
  const hubFile = path.join(ART, row.hub, 'index.html');
  if (!fs.existsSync(hubFile)) continue;
  const dates = [...fs.readFileSync(hubFile, 'utf8').matchAll(/<time datetime="([^"]+)">/g)].map((m) => m[1]).sort();
  const newest = dates[dates.length - 1];
  if (newest && row.date !== newest) staleGradeRows.push(`${row.slug} in ${row.hub}: row ${row.date}, newest ${newest}`);
}
chk(staleGradeRows.length === 0, `per-grade rows show their grade's newest article: ${staleGradeRows.join('; ')}`);

chk(plainRows.length === 0, `hub lesson rows without class="hub-row": ${plainRows.slice(0, 5).join(', ')}`);
chk(missing.length === 0, `hub lesson links with no date: ${missing.slice(0, 5).join(', ')}${missing.length > 5 ? ' …' : ''}`);
chk(wrong.length === 0, wrong.slice(0, 5).join('; '));
chk(stamped >= MIN_STAMPS, `hub lesson links carrying a date (${stamped}, floor ${MIN_STAMPS})`);

if (fails) { console.log(`hub dates FAIL ${fails} of ${n}`); process.exit(1); }
console.log(`hub dates: ok (${stamped} lesson links across ${hubs.length} hubs carry their article's date)`);
