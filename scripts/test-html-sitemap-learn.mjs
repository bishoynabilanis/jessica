#!/usr/bin/env node
/* Does the site map reach the ordered learning guides?
   /learn/ and its two grade guides are real pages a parent uses to follow the
   lessons in order, but they were never in the XML sitemap, so the human site map
   — which is built from it — never linked them (idea 259).

   The map now lists them from the generator, and this checks the result: the three
   links are on /welcome/sitemap/, each one points at a page that exists, and they
   sit under their own heading.

   SITEMAP_LEARN_BAD=1 must FAIL (it drops the links from the map). */
import fs from 'node:fs';
import path from 'node:path';

const BAD = process.env.SITEMAP_LEARN_BAD;
const MAP = 'public/welcome/sitemap/index.html';
const WANT = ['learn/', 'learn/prim5-english-t1/', 'learn/prep3-english-t1/'];
let fails = 0, n = 0;
function chk(c, m) { n++; if (!c) { fails++; console.log('FAIL: ' + m); } }

let html = fs.readFileSync(MAP, 'utf8');
if (BAD === '1') html = html.replace(/<section><h2>الشروحات مرتّبة بالصف والترم<\/h2>[\s\S]*?<\/section>/, '');

chk(html.includes('<h2>الشروحات مرتّبة بالصف والترم</h2>'), 'the map has a section for the ordered guides');
for (const want of WANT) {
  const href = `../../${want}`;
  chk(html.includes(`href="${href}"`), `the map links ${want}`);
  const page = path.join('public', want, 'index.html');
  chk(fs.existsSync(page), `${want} is a real page`);
}

if (fails) { console.log(`sitemap learn FAIL ${fails} of ${n}`); process.exit(1); }
console.log(`sitemap learn: ok (/learn/ and its two guides are listed and resolve)`);
