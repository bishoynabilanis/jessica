#!/bin/sh
# control + mutants: every mutant must make validate_articles.py FAIL; control must pass.
set -u; cd "$(dirname "$0")"; T=$(mktemp -d); D=scripts_fixture; rm -rf "$T"/*
python3 build_articles.py --data fixtures --out "$T/ok" || exit 1
python3 validate_articles.py "$T/ok" fixtures || { echo "CONTROL FAIL"; exit 1; }
echo "control: pass"; F="$T/ok/fixture-lesson/index.html"; bad=0
mut() { # name, python-regex-old, new
  rm -rf "$T/m"; cp -r "$T/ok" "$T/m"
  python3 - "$T/m/fixture-lesson/index.html" "$2" "$3" <<'PY' || { echo "MUTANT $1: anchor missed"; exit 2; }
import sys,re; p,o,n=sys.argv[1:]; h=open(p,encoding='utf-8').read(); r=re.sub(o,n,h,count=1,flags=re.S)
if r==h: sys.exit(1)
open(p,'w',encoding='utf-8').write(r)
PY
  if python3 validate_articles.py "$T/m" fixtures >/dev/null; then echo "MUTANT $1: SURVIVED"; bad=1; else echo "mutant $1: killed"; fi; }
mut h1-differs 'publishable |</span>' 'publishable +</span>'
mut h1-no-ltr-span '<h1><span dir="ltr" lang="en">' '<h1><span>'
mut title-differs '<title>FIXTURE' '<title>Other'
mut no-timezone '"uploadDate": "[^"]*"' '"uploadDate": "2026-12-06"'
mut drop-videoobject '"@type": "VideoObject"' '"@type": "Thing"'
mut eager-iframe ' loading="lazy"' ''
mut answers-open '<details><summary>الإجابة</summary><div>' '<div><div>'
mut no-referrerpolicy ' referrerpolicy="strict-origin-when-cross-origin"' ''
mut cta-gone 'href="https://youtube.com/@JessicaEduEG"' 'href="#"'
mut fb-gone 'facebook.com/people/' 'facebook.com/groups/'
mut skip-link-gone 'class="skip" href="#main"' 'class="skip" href="#top"'
mut main-id-gone '<main id="main">' '<main>'
mut origin-label-gone '<small class="tag">[^<]*</small>' ''
mut sentence-inline 'class="ex"' 'class="x"'
mut sentence-plain '<span dir="ltr" lang="en" class="ex">' '<span dir="ltr" lang="en">'
mut no-lang-en '<span dir="ltr" lang="en">' '<span dir="ltr">'
mut qrow-gone '<div class="qrow">' '<div>'
mut order-swap '<h2>هتعرف إيه' '<h2>جرّب بنفسك'
mut ai-line '<h2>الخلاصة' '<h2>الخلاصة written by AI'
mut bad-canonical 'articles/fixture-lesson/">\n<link rel="icon"' 'articles/other/"><link rel="icon"'
mut inline-script '<h2>الخلاصة' '<script>x()</script><h2>الخلاصة'
mut no-meta-desc 'name="description" content="[^"]*"' 'name="description" content="قصير"'
mut print-css-gone '@media print' '@media scream'
mut print-button-gone 'class="printbtn"' 'class="prnt"'
mut print-js-mutated 'beforeprint' 'beforepr1nt'
mut print-js-deleted '<script>\(function\(\)\{var b=document.*?</script>' ''
mut no-datemodified '"dateModified": "[^"]*",' ''
mut wrong-datemodified '"dateModified": "[^"]*"' '"dateModified": "1999-01-01"'
mut wrong-timerequired '"timeRequired": "PT[0-9]*M"' '"timeRequired": "PT999M"'
mut wrong-wordcount '"wordCount": [0-9]+' '"wordCount": 1'
mut wrong-rt-label '⏱ قراءة حوالي [0-9]+ دقايق' '⏱ قراءة حوالي 999 دقايق'
# prev/next: data with a next slug must emit a link
mkdir -p "$T/d"; python3 - "$T/d" <<'PY'
import json,sys; d=json.load(open('fixtures/fixture-lesson.json')); d['next']='fixture-lesson'; json.dump(d,open(sys.argv[1]+'/fixture-lesson.json','w'),ensure_ascii=False)
PY
python3 build_articles.py --data "$T/d" --out "$T/n" && python3 validate_articles.py "$T/n" "$T/d" >/dev/null && echo "next-link control: pass"
sed -i 's/rel="next" href/rel="nxt" href/' "$T/n/fixture-lesson/index.html"
python3 validate_articles.py "$T/n" "$T/d" >/dev/null && { echo "MUTANT next-link: SURVIVED"; bad=1; } || echo "mutant next-link: killed"
# generator must reject bad data (each case is its own mutant)
gen_bad() { # name, python expression mutating dict d
  python3 - "$T/d" "$2" <<'PY'
import json,sys; p=sys.argv[1]+'/fixture-lesson.json'; d=json.load(open('fixtures/fixture-lesson.json')); exec(sys.argv[2]); json.dump(d,open(p,'w'),ensure_ascii=False)
PY
  if python3 build_articles.py --data "$T/d" --out "$T/x" >/dev/null 2>&1; then echo "MUTANT $1: SURVIVED"; bad=1; else echo "mutant $1: rejected"; fi; }
gen_bad bad-date "d['upload_date']='2026-12-01'"
gen_bad bad-datemodified "d['dateModified']='yesterday'"
gen_bad short-meta "d['meta_description']='قصير'"
gen_bad script-tag "d['think_first']='<script>x()</script>'"
gen_bad onclick-attr "d['common_mistake_html']='<p onclick=\"x()\">a</p>'"
gen_bad javascript-href "d['speaking_html']='<a href=\"javascript:x()\">a</a>'"
gen_bad unknown-grade "d['grade']='سادسة'"
gen_bad two-practice "d['practice']=d['practice'][:2]"
gen_bad eight-practice "d['practice']=d['practice']*2"
gen_bad question-no-answer "d['steps'][0]['complete_answer']=None"
gen_bad bad-origin "d['practice'][0]['origin']='x'"
gen_bad no-origin-label "d['practice'][0]['origin_label']=''"
gen_bad listening-script "d['listening_check']={'title':'t','intro_html':'<script>x</script>','items':[]}"
gen_bad http-cta "d['cta']['app_url']='http://x.example/'"
gen_bad unknown-next "d['next']='no-such-lesson'"
# The real index and Primary 1 hub must match the full source inventory.
python3 build_articles.py --hubs-only --out "$T/hubs" &&
  cmp "$T/hubs/index.html" ../../public/articles/index.html &&
  cmp "$T/hubs/primary-1/index.html" ../../public/articles/primary-1/index.html &&
  echo "article hub generation: pass" || { echo "ARTICLE HUB CONTROL FAIL"; bad=1; }
if python3 build_articles.py --data fixtures --hubs-only >"$T/scope.log" 2>&1 ||
   ! grep -q 'custom data requires an --out' "$T/scope.log"; then
  echo "partial data was not rejected for the production article index"; bad=1
fi
# ---------- Primary 1 print coverage (build_p1.py pages) ----------
PILOT="p1-t1-u1-l1 p1-t1-u1-l3 p1-t1-u2-l1"  # hand-refreshed pilot pages (commit dff6629): checked structurally, not by diff
mkdir -p "$T/p1" && (cd "$T/p1" && python3 "$OLDPWD/build_p1.py" >/dev/null) || { echo "P1 BUILD FAIL"; exit 1; }
p1check() { ok=1; for f in "$1"/p1-*.html; do grep -q '@media print' "$f" && grep -q 'class="printbtn"' "$f" && grep -q 'beforeprint' "$f" && grep -q 'property="og:title"' "$f" && grep -q 'property="og:description"' "$f" && grep -q 'property="og:image"' "$f" && grep -q 'facebook.com/people/' "$f" && grep -q 'class="skip" href="#main"' "$f" && grep -q '<main id="main">' "$f" || { echo "p1 print/og/cta/skip missing: $(basename "$f")"; ok=0; }; done; [ $ok = 1 ]; }
p1check "$T/p1" && echo "p1 print control: pass" || { echo "P1 CONTROL FAIL"; bad=1; }
for f in "$T"/p1/p1-*.html; do
  s=$(basename "$f" .html)
  case " $PILOT " in
    *" $s "*) grep -q '@media print' "../../public/articles/$s/index.html" && grep -q 'class="printbtn"' "../../public/articles/$s/index.html" && grep -q 'beforeprint' "../../public/articles/$s/index.html" && grep -q 'property="og:title"' "../../public/articles/$s/index.html" && grep -q 'property="og:image"' "../../public/articles/$s/index.html" && grep -q 'facebook.com/people/' "../../public/articles/$s/index.html" && grep -q 'class="skip" href="#main"' "../../public/articles/$s/index.html" && grep -q '<main id="main">' "../../public/articles/$s/index.html" || { echo "P1 $s: print/og/cta/skip feature missing in committed pilot page"; bad=1; } ;;
    *) diff -q "$f" "../../public/articles/$s/index.html" >/dev/null || { echo "P1 $s: committed page differs from generator output"; bad=1; } ;;
  esac
done
cp -r "$T/p1" "$T/p1m1" && sed -i 's/class="printbtn"/class="prnt"/' "$T/p1m1/p1-t1-u3-l1.html"
p1check "$T/p1m1" >/dev/null 2>&1 && { echo "MUTANT p1-button: SURVIVED"; bad=1; } || echo "mutant p1-button: killed"
cp -r "$T/p1" "$T/p1m2" && sed -i 's/beforeprint/beforepr1nt/' "$T/p1m2/p1-t1-u4-l1.html"
p1check "$T/p1m2" >/dev/null 2>&1 && { echo "MUTANT p1-script: SURVIVED"; bad=1; } || echo "mutant p1-script: killed"
cp -r "$T/p1" "$T/p1m3" && sed -i 's/@media print/@media scream/' "$T/p1m3/p1-t1-u6-l3.html"
p1check "$T/p1m3" >/dev/null 2>&1 && { echo "MUTANT p1-css: SURVIVED"; bad=1; } || echo "mutant p1-css: killed"
cp -r "$T/p1" "$T/p1m4" && sed -i 's/property="og:title"/property="og-tite"/' "$T/p1m4/p1-t1-u2-l3.html"
p1check "$T/p1m4" >/dev/null 2>&1 && { echo "MUTANT p1-og: SURVIVED"; bad=1; } || echo "mutant p1-og: killed"
cp -r "$T/p1" "$T/p1m5" && sed -i 's|facebook.com/people/|facebook.com/groups/|' "$T/p1m5/p1-t1-u2-l3.html"
p1check "$T/p1m5" >/dev/null 2>&1 && { echo "MUTANT p1-fb: SURVIVED"; bad=1; } || echo "mutant p1-fb: killed"
cp -r "$T/p1" "$T/p1m6" && sed -i 's/class="skip" href="#main"/class="skip" href="#top"/' "$T/p1m6/p1-t1-u4-l1.html"
p1check "$T/p1m6" >/dev/null 2>&1 && { echo "MUTANT p1-skip: SURVIVED"; bad=1; } || echo "mutant p1-skip: killed"
rm -rf "$T"; [ $bad = 0 ] && echo "ALL PASS" || { echo "FAILURES"; exit 1; }
