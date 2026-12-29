#!/usr/bin/env node
/* Does every article hub carry the structured data it never had?
   The seven hubs (/articles/, grade-4/5/7/8/9, primary-1) carried no JSON-LD at all:
   a crawler saw a list of links with no trail and no list object. Each now carries one
   BreadcrumbList (الرئيسية ← المقالات ← الصف) and one ItemList holding the same lesson
   links, in the same order, as the page prints (idea 254).

   This checks the two blocks against the page itself: the trail ends on the page's own
   canonical URL, and the ItemList has exactly as many entries as the page has distinct
   lesson links, with no URL twice.

   HUB_LD_BAD=1 must FAIL (it empties the first ItemList it finds). */
import fs from 'node:fs';
import path from 'node:path';

const BAD = process.env.HUB_LD_BAD;
const ART = 'public/articles';
const BASE = 'https://bishoynabilanis.github.io/jessica';
let fails = 0, n = 0;
function chk(c, m) { n++; if (!c) { fails++; console.log('FAIL: ' + m); } }

const hubs = ['index.html', 'primary-1/index.html']
  .map((p) => path.join(ART, p))
  .concat(fs.readdirSync(ART).filter((d) => /^grade-\d+$/.test(d)).map((d) => path.join(ART, d, 'index.html')))
  .filter((f) => fs.existsSync(f));

const problems = [];
let checked = 0;
for (const hub of hubs) {
  let html = fs.readFileSync(hub, 'utf8');
  const name = path.relative(ART, path.dirname(hub)) || 'articles';
  const canon = (html.match(/<link rel="canonical" href="([^"]+)"/) || [])[1];
  const crumbs = [...html.matchAll(/<script[^>]+data-hub="breadcrumb"[^>]*>([\s\S]*?)<\/script>/g)].map((m) => m[1]);
  const lists = [...html.matchAll(/<script[^>]+data-hub="items"[^>]*>([\s\S]*?)<\/script>/g)].map((m) => m[1]);
  if (BAD === '1' && lists.length) lists[0] = lists[0].replace(/"itemListElement":\s*\[[\s\S]*?\]/, '"itemListElement":[]');
  checked += 1;
  if (crumbs.length !== 1) { problems.push(`${name}: ${crumbs.length} breadcrumb blocks`); continue; }
  if (lists.length !== 1) { problems.push(`${name}: ${lists.length} item list blocks`); continue; }
  let bc, il;
  try { bc = JSON.parse(crumbs[0]); il = JSON.parse(lists[0]); } catch (e) { problems.push(`${name}: JSON does not parse (${e.message})`); continue; }
  if (bc['@type'] !== 'BreadcrumbList') problems.push(`${name}: the breadcrumb block is not a BreadcrumbList`);
  const trail = bc.itemListElement || [];
  const wantLen = canon && canon.replace(/\/$/, '') === `${BASE}/articles` ? 2 : 3;
  if (trail.length !== wantLen) problems.push(`${name}: trail has ${trail.length} steps, expected ${wantLen}`);
  if ((trail[0] || {}).item !== `${BASE}/`) problems.push(`${name}: the trail does not start at the home page`);
  if ((trail[1] || {}).item !== `${BASE}/articles/`) problems.push(`${name}: the trail does not pass through /articles/`);
  if (wantLen === 3 && (trail[2] || {}).item !== canon) problems.push(`${name}: the trail does not end on the page's canonical URL`);
  trail.forEach((step, i) => { if (step.position !== i + 1) problems.push(`${name}: breadcrumb position ${step.position} out of order`); });

  if (il['@type'] !== 'ItemList') problems.push(`${name}: the item block is not an ItemList`);
  const items = il.itemListElement || [];
  if (il.numberOfItems !== items.length) problems.push(`${name}: numberOfItems ${il.numberOfItems} but ${items.length} entries`);
  /* The page's own list is the <ul class="hub-links"> block — the lessons on a grade
     hub, the six grade hubs on /articles/. The date blocks further down repeat rows
     and are not the list the ItemList mirrors. */
  const ownList = (html.split('<ul class="hub-links">')[1] || '').split('</ul>')[0];
  const printed = new Set();
  for (const row of ownList.split('<li').slice(1)) {
    const m = row.match(/<a href="([^"]+)">/);
    if (!m) continue;
    printed.add(m[1].replace(/\/$/, '').split('/').pop());
  }
  if (items.length !== printed.size) problems.push(`${name}: ${items.length} items for ${printed.size} links in the page's own list`);
  const seen = new Set();
  for (const it of items) {
    if (!/^https:\/\/bishoynabilanis\.github\.io\/jessica\/articles\/[a-z0-9-]+\/$/.test(it.url || '')) problems.push(`${name}: item url is not an /articles/ URL (${it.url})`);
    if (seen.has(it.url)) problems.push(`${name}: duplicate item url ${it.url}`);
    seen.add(it.url);
  }
}

chk(hubs.length === 7, `hubs checked (${hubs.length})`);
chk(problems.length === 0, problems.slice(0, 6).join('; '));
if (fails) { console.log(`hub jsonld FAIL ${fails} of ${n}`); process.exit(1); }
console.log(`hub jsonld: ok (${checked} hubs carry one BreadcrumbList and one ItemList matching their own links)`);
