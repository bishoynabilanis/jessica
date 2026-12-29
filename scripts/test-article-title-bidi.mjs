#!/usr/bin/env node
/* Does an English title in a hub list keep its punctuation on its own side, without
   dragging any Arabic into the island?
   Titles are Arabic with an English tail: «شرح إنجليزي … | Unit 5 Lesson 6 | Come,
   Explore with Us!». The «!» is a neutral character, so in an RTL paragraph it took
   the paragraph direction and rendered at the wrong end of the line — «!Explore with
   Us». The fix isolates the Latin run in <bdi dir="ltr">, which keeps both the word
   order and the trailing punctuation right.

   The island must hold Latin letters only (and the punctuation stuck to them). An
   island that swallows Arabic flips what it contains: a page range reads «ص 37–36»
   and the brackets of «(تالتة إعدادي)» turn around (Yasser on #450).

   This checks every hub row, not only the mixed ones that broke, and it holds the
   visible text to the baseline recorded before the change
   (scripts/article-hub-row-text.json), so isolation can never rewrite a title.

   BIDI_BAD=1 must FAIL (it strips the isolation from the first row that has one). */
import fs from 'node:fs';
import path from 'node:path';

const BAD = process.env.BIDI_BAD;
const ART = 'public/articles';
const ARABIC = /[\u0600-\u06FF\u0750-\u077F\uFB50-\uFDFF\uFE70-\uFEFF]/;
const BASE = JSON.parse(fs.readFileSync('scripts/article-hub-row-text.json', 'utf8'));
let fails = 0, n = 0;
function chk(c, m) { n++; if (!c) { fails++; console.log('FAIL: ' + m); } }

const hubs = ['index.html', 'primary-1/index.html']
  .map((p) => path.join(ART, p))
  .concat(fs.readdirSync(ART).filter((d) => /^grade-\d+$/.test(d)).map((d) => path.join(ART, d, 'index.html')))
  .filter((f) => fs.existsSync(f));

const strip = (s) => s.replace(/<[^>]+>/g, '')
  .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
  .replace(/&quot;/g, '"').replace(/&#x27;/g, "'").trim();

let checked = 0, isolated = 0, compared = 0;
const problems = [], arabicIslands = [], textDrift = [];
for (const hub of hubs) {
  const dir = path.relative(ART, path.dirname(hub)) || 'articles';
  let html = fs.readFileSync(hub, 'utf8');
  if (BAD === '1') html = html.replace('<bdi dir="ltr">', '<span>').replace('</bdi>', '</span>');
  for (const row of html.split('<li class="hub-row">').slice(1)) {
    const m = row.match(/<a href="([^"]+)">([\s\S]*?)<\/a>/);
    if (!m) continue;
    const slug = m[1].replace(/\/$/, '').split('/').pop();
    const title = m[2];
    const key = `${dir}|${slug}`;
    if (key in BASE) {
      compared += 1;
      if (strip(title) !== BASE[key]) textDrift.push(`${key}: «${strip(title).slice(0, 40)}» vs baseline «${BASE[key].slice(0, 40)}»`);
    }
    if (!/[A-Za-z]/.test(title)) continue;
    checked += 1;
    const islands = [...title.matchAll(/<bdi dir="ltr">([\s\S]*?)<\/bdi>/g)].map((x) => x[1]);
    if (!islands.length) { problems.push(`${dir}: no isolation in «${title.slice(0, 40)}»`); continue; }
    isolated += 1;
    for (const island of islands) {
      if (ARABIC.test(island)) arabicIslands.push(`${dir}: an island holds Arabic «${island.slice(0, 40)}»`);
      if (!/[A-Za-z]/.test(island)) problems.push(`${dir}: an island holds no Latin letters «${island.slice(0, 40)}»`);
      if (!/^[0-9A-Za-z]/.test(island) || !/[0-9A-Za-z!?.]$/.test(island)) problems.push(`${dir}: an island does not start and end on its Latin run «${island.slice(0, 40)}»`);
    }
    /* A lesson number glued to the English stretch belongs inside the island: an island
       that stopped at the last Latin letter left the «1» behind and the row read
       «1 Unit 3 Lesson» (Ibrahim on 7543d4c). */
    for (const m2 of title.matchAll(/([0-9])( ?)<bdi dir="ltr">|<\/bdi>( ?)([0-9])/g)) {
      problems.push(`${dir}: a digit sits outside the island in «${title.slice(0, 40)}»`);
    }
    const outside = title.replace(/<bdi dir="ltr">[\s\S]*?<\/bdi>/g, '');
    if (/[!?]/.test(outside)) problems.push(`${dir}: a ! or ? sits outside the island in «${title.slice(0, 40)}»`);
  }
}
chk(checked > 100, `hub rows with an English title (${checked})`);
chk(isolated === checked, `${isolated} of ${checked} English titles isolated`);
chk(arabicIslands.length === 0, arabicIslands.slice(0, 5).join('; '));
chk(problems.length === 0, problems.slice(0, 5).join('; '));
chk(compared >= 150, `hub rows compared with the recorded baseline (${compared})`);
chk(textDrift.length === 0, textDrift.slice(0, 5).join('; '));

if (fails) { console.log(`title bidi FAIL ${fails} of ${n}`); process.exit(1); }
console.log(`title bidi: ok (${isolated} English titles keep their punctuation inside a Latin-only bdi island; ${compared} rows match the baseline text)`);
