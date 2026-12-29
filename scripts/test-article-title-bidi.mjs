#!/usr/bin/env node
/* Does an English title in a hub list keep its punctuation on its own side?
   Titles are Arabic with an English tail: «شرح إنجليزي … | Unit 5 Lesson 6 | Come,
   Explore with Us!». The «!» is a neutral character, so in an RTL paragraph it took
   the paragraph direction and rendered at the wrong end of the line — «!Explore with
   Us». The fix isolates the English stretch in <bdi dir="ltr">, which keeps both the
   word order and the trailing punctuation right.

   This checks the hubs and the two index blocks: wherever a row title carries Latin
   letters, it must sit inside a bdi island, and any ASCII «!» or «?» in the title
   must be inside that island too.

   BIDI_BAD=1 must FAIL (it strips the isolation from the first row that has one). */
import fs from 'node:fs';
import path from 'node:path';

const BAD = process.env.BIDI_BAD;
const ART = 'public/articles';
let fails = 0, n = 0;
function chk(c, m) { n++; if (!c) { fails++; console.log('FAIL: ' + m); } }

const hubs = ['index.html', 'primary-1/index.html']
  .map((p) => path.join(ART, p))
  .concat(fs.readdirSync(ART).filter((d) => /^grade-\d+$/.test(d)).map((d) => path.join(ART, d, 'index.html')))
  .filter((f) => fs.existsSync(f));

let checked = 0, isolated = 0;
const problems = [];
for (const hub of hubs) {
  let html = fs.readFileSync(hub, 'utf8');
  if (BAD === '1') html = html.replace('<bdi dir="ltr">', '<span>').replace('</bdi>', '</span>');
  for (const row of html.split('<li').slice(1)) {
    const title = (row.match(/<a href="[^"]+">([\s\S]*?)<\/a>/) || [])[1];
    if (!title || !/[A-Za-z]/.test(title)) continue;
    checked += 1;
    const islands = [...title.matchAll(/<bdi dir="ltr">[\s\S]*?<\/bdi>/g)].map((m) => m[0]);
    if (!islands.length) { problems.push(`${path.basename(path.dirname(hub))}: no isolation in «${title.slice(0, 40)}»`); continue; }
    isolated += 1;
    const outside = title.replace(/<bdi dir="ltr">[\s\S]*?<\/bdi>/g, '');
    if (/[!?]/.test(outside)) problems.push(`${path.basename(path.dirname(hub))}: a ! or ? sits outside the island in «${title.slice(0, 40)}»`);
  }
}
chk(checked > 100, `hub rows with an English title (${checked})`);
chk(isolated === checked, `${isolated} of ${checked} English titles isolated`);
chk(problems.length === 0, problems.slice(0, 5).join('; '));

if (fails) { console.log(`title bidi FAIL ${fails} of ${n}`); process.exit(1); }
console.log(`title bidi: ok (${isolated} English titles keep their punctuation inside a bdi island)`);
