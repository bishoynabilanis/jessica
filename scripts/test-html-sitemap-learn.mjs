#!/usr/bin/env node
/* Does the site map reach the ordered learning guides?
   /learn/ and its two grade guides are real pages a parent uses to follow the
   lessons in order. They are in the XML sitemap (sitemap-pages.xml carries all
   three) but the map generator had no bucket for them, so neither reader map
   listed them (idea 259).

   Both maps now list them from the child sitemaps, and this checks the result: the
   three links are on /welcome/sitemap/ and on /welcome/en/sitemap/, each one points
   at a page that exists, and they sit under their own heading.

   SITEMAP_LEARN_BAD=1 must FAIL (it drops the links from the Arabic map). */
import fs from 'node:fs';
import path from 'node:path';

const BAD = process.env.SITEMAP_LEARN_BAD;
const MAPS = [
  { file: 'public/welcome/sitemap/index.html', prefix: '../../', heading: 'الشروحات مرتّبة بالصف والترم', label: 'Arabic map' },
  { file: 'public/welcome/en/sitemap/index.html', prefix: '../../../', heading: 'Learning guides (Arabic)', label: 'English map' },
];
const WANT = ['learn/', 'learn/prim5-english-t1/', 'learn/prep3-english-t1/'];
let fails = 0, n = 0;
function chk(c, m) { n++; if (!c) { fails++; console.log('FAIL: ' + m); } }

for (const map of MAPS) {
  let html = fs.readFileSync(map.file, 'utf8');
  if (BAD === '1' && map.label === 'Arabic map') {
    // Drop the learn section itself, not the first section on the page: the control
    // has to fail on the links this test exists for.
    html = html.replace(new RegExp(`<section><h2>${map.heading}</h2>[\\s\\S]*?</section>`), '');
  }
  chk(html.includes(`<h2>${map.heading}</h2>`), `${map.label} has a section for the ordered guides`);
  for (const want of WANT) {
    chk(html.includes(`href="${map.prefix}${want}"`), `${map.label} links ${want}`);
  }
}

for (const want of WANT) {
  chk(fs.existsSync(path.join('public', want, 'index.html')), `${want} is a real page`);
}

if (fails) { console.log(`sitemap learn FAIL ${fails} of ${n}`); process.exit(1); }
console.log(`sitemap learn: ok (/learn/ and its two guides are listed on both maps and resolve)`);
