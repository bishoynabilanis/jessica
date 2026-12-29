#!/usr/bin/env node
/* Does every video lesson show the date it went up, and only when it has one?
   The article pages print their date; the 196 watch pages printed none, so a lesson
   looked undated to a reader even though its VideoObject carried the uploadDate
   (idea 256). Each page now prints it under the title, in the same words and digits
   the article pages use («٢ ديسمبر ٢٠٢٦»), taken from that same uploadDate.

   A page with no uploadDate prints nothing: no page invents a date it does not have.

   WATCH_DATE_BAD=1 must FAIL (it drops the date from the first dated page). */
import fs from 'node:fs';
import path from 'node:path';

const BAD = process.env.WATCH_DATE_BAD;
const WATCH = 'public/watch';
const AR_DIGITS = '٠١٢٣٤٥٦٧٨٩';
const MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
let fails = 0, n = 0;
function chk(c, m) { n++; if (!c) { fails++; console.log('FAIL: ' + m); } }

function arabicDate(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso || '');
  if (!m) return null;
  const d = (s) => String(s).replace(/[0-9]/g, (x) => AR_DIGITS[Number(x)]);
  return `${d(Number(m[3]))} ${MONTHS[Number(m[2]) - 1]} ${d(m[1])}`;
}

/* Every watch page, including the grammar pages under public/watch/grammar/<slug>/. */
const pages = [];
(function walk(dir) {
  for (const d of fs.readdirSync(dir, { withFileTypes: true })) {
    const f = path.join(dir, d.name);
    if (d.isDirectory()) walk(f);
    else if (d.name === 'index.html') pages.push(f);
  }
})(WATCH);

let dated = 0, undated = 0;
const bad = [];
for (const f of pages) {
  let html = fs.readFileSync(f, 'utf8');
  const upload = (html.match(/"uploadDate":\s*"([^"]+)"/) || [])[1];
  const stamps = [...html.matchAll(/<p class="pubdate"[^>]*><time datetime="([^"]+)">([^<]+)<\/time><\/p>/g)];
  if (BAD === '1' && dated === 0 && upload) html = html.replace(/<p class="pubdate"[^>]*>[\s\S]*?<\/p>/, '');
  const now = [...html.matchAll(/<p class="pubdate"[^>]*><time datetime="([^"]+)">([^<]+)<\/time><\/p>/g)];
  if (!upload) {
    undated += 1;
    if (now.length) bad.push(`${f}: prints a date but declares no uploadDate`);
    continue;
  }
  dated += 1;
  if (now.length !== 1) { bad.push(`${f}: ${now.length} date lines for one uploadDate`); continue; }
  if (now[0][1] !== upload) bad.push(`${f}: datetime ${now[0][1]} vs uploadDate ${upload}`);
  const want = arabicDate(upload);
  if (now[0][2].trim() !== want) bad.push(`${f}: shows «${now[0][2].trim()}» instead of «${want}»`);
  if (!/[\u0660-\u0669]/.test(now[0][2])) bad.push(`${f}: the date is not in Arabic digits (${now[0][2]})`);
}

chk(pages.length >= 220, `watch pages checked (${pages.length})`);
chk(dated >= 215, `watch pages with an uploadDate (${dated})`);
chk(undated >= 1, `watch pages without an uploadDate (${undated})`);
chk(bad.length === 0, bad.slice(0, 5).join('; '));

if (fails) { console.log(`watch date FAIL ${fails} of ${n}`); process.exit(1); }
console.log(`watch date: ok (${dated} pages print their uploadDate, ${undated} page(s) with none print nothing)`);
