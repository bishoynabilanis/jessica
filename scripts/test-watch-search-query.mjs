#!/usr/bin/env node
/* Does the /watch/ search read a query the way a pupil writes it?
   The first cut only stripped «الوحدة» and «الصف», so «درس 2» matched «المدرسة»
   and «الوحدة 2» instead of the lesson, «الوحدة 3 درس 2» matched nothing, and
   «المدرسه» matched nothing because ة and ه were not folded (Ibrahim and Yasser on
   #455). The rules now live in public/watch/search-core.mjs, and this runs them
   against the real index.

   WATCH_QUERY_BAD=1 must FAIL (it reads «درس 2» as a plain word). */
import fs from 'node:fs';
import { normalize, parseQuery, matches } from '../public/watch/search-core.mjs';

const BAD = process.env.WATCH_QUERY_BAD;
const index = JSON.parse(fs.readFileSync('public/watch/search-index.json', 'utf8'));
let fails = 0, n = 0;
function chk(c, m) { n++; if (!c) { fails++; console.log('FAIL: ' + m); } }

const parse = (q) => BAD === '1' && q === 'درس 2' ? { unit: null, lesson: null, grades: null, slug: null, words: ['درس', '2'] } : parseQuery(q);
const find = (q) => index.filter((item) => matches(item, parse(q)));

chk(index.length >= 215, `index entries (${index.length})`);
chk(index.every((i) => Number.isInteger(i.lesson)), 'every entry carries a lesson number');

const lesson2 = index.filter((i) => i.lesson === 2);
const gotLesson2 = find('درس 2');
chk(lesson2.length >= 20, `entries with lesson 2 (${lesson2.length})`);
chk(gotLesson2.length === lesson2.length, `«درس 2» returns every lesson-2 entry (${gotLesson2.length} of ${lesson2.length})`);
chk(gotLesson2.every((i) => i.lesson === 2), '«درس 2» returns nothing else');

const u3l2 = index.filter((i) => i.unit === 3 && i.lesson === 2);
const gotU3L2 = find('الوحدة 3 درس 2');
chk(u3l2.length >= 3, `entries at unit 3 lesson 2 (${u3l2.length})`);
chk(gotU3L2.length === u3l2.length && gotU3L2.every((i) => i.unit === 3 && i.lesson === 2), `«الوحدة 3 درس 2» returns exactly unit 3 lesson 2 (${gotU3L2.length})`);

const madrasa = find('المدرسه');
chk(madrasa.length >= 1, `«المدرسه» finds «المدرسة» (${madrasa.length})`);
chk(madrasa.every((i) => normalize(i.title).includes('المدرسه')), '«المدرسه» returns only titles that spell it that way');

const g8 = find('الصف 8');
chk(g8.length >= 40 && g8.every((i) => i.grade === 8), `«الصف 8» returns grade 8 only (${g8.length})`);

const prep1 = find('الصف الأول الإعدادي');
chk(prep1.length >= 20 && prep1.every((i) => i.grade === 7), `«الصف الأول الإعدادي» returns prep 1 only (${prep1.length})`);
const first = find('الصف الأول');
chk(first.every((i) => i.grade === 1 || i.grade === 7), '«الصف الأول» stays inside the two first grades');

/* The stage word is matched against normalized text, so its key has to be spelled
   the way normalize writes it: «الابتدائي» normalized ends in ي, and a key still
   written with ئ never matches, which silently dropped «الابتدائي» back to both
   stages (Main on #455). Both spellings a pupil might type must land on one stage. */
for (const [word, grade] of [['الابتدائي', 1], ['الابتدائى', 1], ['الابتدائي', 1], ['الإعدادي', 7], ['الاعدادي', 7], ['الاعدادى', 7]]) {
  const q = parseQuery(`الصف الأول ${word}`);
  chk(JSON.stringify(q.grades) === `[${grade}]`, `«الصف الأول ${word}» parses to grade ${grade} alone (${JSON.stringify(q.grades)})`);
  chk(q.words.length === 0, `«الصف الأول ${word}» leaves no stage word behind (${JSON.stringify(q.words)})`);
  const hit = find(`الصف الأول ${word}`);
  chk(hit.length >= 5 && hit.every((i) => i.grade === grade), `«الصف الأول ${word}» returns grade ${grade} only (${hit.length})`);
}

chk(find('التوازن').some((i) => i.slug === 'pr2-extra-digital-balance'), '«التوازن» finds the supplementary lesson');
chk(find('grammar can').some((i) => i.href === './grammar/can/'), '«grammar can» finds the grammar page');

if (fails) { console.log(`watch search query FAIL ${fails} of ${n}`); process.exit(1); }
console.log(`watch search query: ok (lesson numbers, unit+lesson, ة/ه and spelled grades all read as filters)`);
