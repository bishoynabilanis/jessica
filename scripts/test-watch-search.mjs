#!/usr/bin/env node
/* Does /watch/ search everything it lists, from a local index?
   The hub carried a filter that only hid and showed the rows already on the page,
   and the grammar pages were not on the page at all. The search now reads a static
   index built at build time from the same data the pages come from, and filters it
   in the browser: nothing about the query is sent anywhere (idea 258).

   This checks the index against the site: every entry points at a page that exists,
   every page that carries an uploadDate is in the index, no entry repeats, and the
   hub loads the search. It also refuses an index or a script that would talk to a
   server.

   WATCH_SEARCH_BAD=1 must FAIL (it drops the last index entry). */
import fs from 'node:fs';
import path from 'node:path';

const BAD = process.env.WATCH_SEARCH_BAD;
const WATCH = 'public/watch';
let fails = 0, n = 0;
function chk(c, m) { n++; if (!c) { fails++; console.log('FAIL: ' + m); } }

const raw = JSON.parse(fs.readFileSync(path.join(WATCH, 'search-index.json'), 'utf8'));
const index = BAD === '1' ? raw.slice(0, -1) : raw;
chk(Array.isArray(index) && index.length >= 215, `index entries (${index.length})`);

const hrefs = index.map((e) => e.href);
const slugs = index.map((e) => e.slug);
chk(new Set(hrefs).size === hrefs.length, 'no entry repeats a link');
chk(new Set(slugs).size === slugs.length, 'no entry repeats a slug');

const broken = hrefs.filter((h) => !fs.existsSync(path.join(WATCH, h.replace(/^\.\//, ''), 'index.html')));
chk(broken.length === 0, `entries pointing at a missing page: ${broken.slice(0, 5).join(', ')}`);

/* Coverage: every watch page that carries an uploadDate is searchable, and the
   redirect page (no date, only forwards) is not. */
const pages = [];
(function walk(dir) {
  for (const d of fs.readdirSync(dir, { withFileTypes: true })) {
    const f = path.join(dir, d.name);
    if (d.isDirectory()) walk(f);
    else if (d.name === 'index.html') pages.push(f);
  }
})(WATCH);
const dated = pages.filter((f) => /"uploadDate":/.test(fs.readFileSync(f, 'utf8')))
  .map((f) => path.relative(WATCH, path.dirname(f)).replace(/\\/g, '/'));
const missing = dated.filter((rel) => !hrefs.includes(`./${rel}/`));
chk(dated.length >= 215, `watch pages with an uploadDate (${dated.length})`);
chk(missing.length === 0, `pages missing from the index: ${missing.slice(0, 5).join(', ')}`);
chk(!hrefs.includes('./pr2-t1-u3-l2/'), 'the redirect page is not in the index');

const hub = fs.readFileSync(path.join(WATCH, 'index.html'), 'utf8');
chk(hub.includes('id="watch-search"'), 'the hub carries the search block');
chk(hub.includes('src="search.js"'), 'the hub loads the search script');
chk(hub.includes('id="watch-query"'), 'the hub carries the search field');

const js = fs.readFileSync(path.join(WATCH, 'search.js'), 'utf8');
chk(!/https?:\/\//.test(js.replace(/^\s*\/\*[\s\S]*?\*\//, '')), 'the search script names no remote host');
chk(/fetch\(indexUrl/.test(js) && /new URL\('search-index\.json', import\.meta\.url\)/.test(js), 'the script fetches only its own index');
chk(!/XMLHttpRequest|sendBeacon|WebSocket/.test(js), 'the script sends nothing anywhere');
chk(/from '\.\/search-core\.mjs'/.test(js), 'the script takes its rules from the shared core');
chk(fs.existsSync(path.join(WATCH, 'search-core.mjs')), 'the shared rules file ships with the page');

if (fails) { console.log(`watch search FAIL ${fails} of ${n}`); process.exit(1); }
console.log(`watch search: ok (${index.length} entries, ${dated.length} dated pages all searchable, nothing leaves the browser)`);
