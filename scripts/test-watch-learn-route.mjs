#!/usr/bin/env node
/* Does every lesson page on /watch/ lead anywhere on /learn/?
   141 of the 198 lesson pages carried no route to /learn/ at all: only grades 5
   and 9 had the line, because only they have a collection of their own. Every
   other English grade now links the /learn/ index, which lists the guides by
   grade and term; science lessons keep none, because /learn/ holds English
   guides and a science lesson has nothing to find there.

   WATCH_LEARN_BAD=1..3 must FAIL (1 an English lesson with no /learn/ link,
   2 a grade-5 lesson pointed at the wrong destination, 3 a science lesson given
   an English guide link). */
import fs from 'node:fs';
import path from 'node:path';
import { linkTarget } from './lib/link-targets.mjs';

const BAD = process.env.WATCH_LEARN_BAD;
const WATCH = 'public/watch';
const COLLECTION = { 'الخامس الابتدائي': 'prim5-english-t1', 'الثالث الإعدادي': 'prep3-english-t1' };
let fails = 0, n = 0;
function chk(c, m) { n++; if (!c) { fails++; console.log('FAIL: ' + m); } }

const pages = fs.readdirSync(WATCH, { withFileTypes: true })
  .filter((d) => d.isDirectory())
  .map((d) => `${WATCH}/${d.name}/index.html`)
  .filter((p) => fs.existsSync(p));

chk(pages.length > 150, `watch lesson pages found (${pages.length})`);

const problems = [];
let english = 0, science = 0, collections = 0;
for (const page of pages) {
  const html = fs.readFileSync(page, 'utf8');
  if (/http-equiv="refresh"/.test(html)) continue;          // moved-slug redirect page
  const slug = page.split('/')[2];
  if (slug === 'grammar') continue;                          // the grammar hub, not a lesson
  const isScience = /-sci-/.test(slug);
  const title = (html.match(/"name": "شرح درس [^"]*"/) || [''])[0];
  const learnHrefs = [...html.matchAll(/class="learn-hub"><a href="([^"]+)"/g)].map((m) => m[1]);

  if (isScience) {
    science += 1;
    if (BAD === '3') learnHrefs.push('../../learn/prim5-english-t1/');
    if (learnHrefs.length) problems.push(`${page} is a science lesson but links an English guide: ${learnHrefs.join(', ')}`);
    continue;
  }
  english += 1;
  if (BAD === '1' && slug === 'p1-t1-u1-l1') learnHrefs.length = 0;   // the control: one lesson loses its line
  if (!learnHrefs.length) { problems.push(`${page} has no /learn/ link`); continue; }
  if (learnHrefs.length > 1) problems.push(`${page} links /learn/ more than once: ${learnHrefs.join(', ')}`);
  const href = learnHrefs[0];
  const target = linkTarget(page, href);
  if (!target || !fs.existsSync(target)) problems.push(`${page}: the /learn/ link resolves to nothing (${href})`);

  const want = Object.keys(COLLECTION).find((g) => title.includes(g));
  if (want) {
    collections += 1;
    const expected = COLLECTION[BAD === '2' && want === 'الخامس الابتدائي' ? 'الثالث الإعدادي' : want];
    if (!href.includes(`/learn/${expected}/`)) problems.push(`${page} should link /learn/${expected}/ but links ${href}`);
  } else if (!/\/learn\/$/.test(href.replace(/\/\/$/, '/')) && !href.endsWith('../../learn/')) {
    problems.push(`${page} has no collection of its own but links one: ${href}`);
  }
}

chk(english > 120, `English lesson pages checked (${english})`);
chk(science > 20, `science lesson pages checked (${science})`);
chk(collections === 2 * 0 + collections && collections > 0, `lessons in a grade with its own collection (${collections})`);
chk(problems.length === 0, problems.slice(0, 6).join('; '));

if (fails) { console.log(`watch learn route FAIL ${fails} of ${n}`); process.exit(1); }
console.log(`watch learn route: ok (${english} English lesson pages reach /learn/, ${science} science lessons left alone${BAD ? `; BAD=${BAD}` : ''})`);
