#!/bin/sh
# control + mutants: every mutant must make check-birthday.mjs FAIL; control must pass.
set -u; cd "$(dirname "$0")/.."; T=$(mktemp -d); bad=0
mkdir -p "$T/fonts"
cp public/birthday/index.html "$T/page.html"; cp bday/card.tpl.html "$T/card.tpl.html"
cp public/birthday/fonts/*.woff2 "$T/fonts/"; cp public/sitemap.xml "$T/sitemap.xml"
node scripts/check-birthday.mjs "$T/page.html" "$T/card.tpl.html" "$T/fonts" "$T/sitemap.xml" || { echo "CONTROL FAIL"; exit 1; }
echo "control: pass"
mut() { # name, sed-regex-old, new
  cp "$T/page.html" "$T/m.html"
  python3 - "$T/m.html" "$2" "$3" <<'PY' || { echo "MUTANT $1: anchor missed"; bad=1; return; }
import sys,re; p,o,n=sys.argv[1:]; h=open(p,encoding='utf-8').read(); r=re.sub(o,n,h,count=1,flags=re.S)
if r==h: sys.exit(1)
open(p,'w',encoding='utf-8').write(r)
PY
  if node scripts/check-birthday.mjs "$T/m.html" "$T/card.tpl.html" "$T/fonts" "$T/sitemap.xml" >/dev/null 2>&1; then echo "MUTANT $1: SURVIVED"; bad=1; else echo "mutant $1: killed"; fi; }
mut fetch-injected "var NAME_RE" "fetch('/track'); var NAME_RE"
mut storage-used "var NAME_RE" "localStorage.setItem('n','x'); var NAME_RE"
mut beacon-used "var NAME_RE" "navigator.sendBeacon('/x'); var NAME_RE"
mut form-added "<main>" "<main><form action=\"/x\">"
mut button-enabled 'id="go" disabled' 'id="go"'
mut gate-removed 'goBtn.disabled = !nameEl.value.trim()' 'goBtn.disabled = false'
mut adult-only '<button type="button" class="go"' '<span>أنا ولي الأمر أو بالغ</span><button type="button" class="go"'
mut checkbox-added '<button type="button" class="go"' '<input type="checkbox" id="c"><button type="button" class="go"'
mut google-fonts '</style>' '@import url(https://fonts.googleapis.com/x.css);</style>'
mut digits-allowed 'A-Za-z' 'A-Za-z0-9'
mut dob-field '<label for="name">' '<label for="dob">تاريخ الميلاد<input type="date" id="dob"></label><label for="name">'
mut evil-link 'https://www.youtube.com/@JessicaEduEG' 'https://evil.example/'
mut og-title-gone 'كارت تهنئة بعيد ميلاد من جيسيكا' 'عيد ميلاد'
mut sub-confirmation 'youtube.com/@JessicaEduEG' 'youtube.com/@JessicaEduEG?sub_confirmation=1'
# template drift: change the tpl copy only
cp "$T/card.tpl.html" "$T/m.tpl"
python3 - "$T/m.tpl" <<'PY'
import sys; p=sys.argv[1]; h=open(p,encoding='utf-8').read(); open(p,'w',encoding='utf-8').write(h.replace('عيد ميلاد سعيد','عيد ميلاد سعيد جدًا',1))
PY
if node scripts/check-birthday.mjs "$T/page.html" "$T/m.tpl" "$T/fonts" "$T/sitemap.xml" >/dev/null 2>&1; then echo "MUTANT template-drift: SURVIVED"; bad=1; else echo "mutant template-drift: killed"; fi
# font file missing
mkdir -p "$T/f2"; cp "$T/fonts"/*.woff2 "$T/f2/"; rm "$T/f2/cairo-arabic-700-normal.woff2"
if node scripts/check-birthday.mjs "$T/page.html" "$T/card.tpl.html" "$T/f2" "$T/sitemap.xml" >/dev/null 2>&1; then echo "MUTANT font-missing: SURVIVED"; bad=1; else echo "mutant font-missing: killed"; fi
# sitemap entry missing
grep -v 'birthday/' "$T/sitemap.xml" > "$T/sm2.xml"
if node scripts/check-birthday.mjs "$T/page.html" "$T/card.tpl.html" "$T/fonts" "$T/sm2.xml" >/dev/null 2>&1; then echo "MUTANT sitemap-missing: SURVIVED"; bad=1; else echo "mutant sitemap-missing: killed"; fi
rm -rf "$T"; [ $bad = 0 ] && echo "ALL PASS" || { echo "FAILURES"; exit 1; }
