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
mut h1-no-ltr-span '<h1><span dir="ltr">' '<h1><span>'
mut title-differs '<title>FIXTURE' '<title>Other'
mut no-timezone '"uploadDate": "[^"]*"' '"uploadDate": "2026-12-06"'
mut drop-videoobject '"@type": "VideoObject"' '"@type": "Thing"'
mut eager-iframe ' loading="lazy"' ''
mut answers-open '<details><summary>الإجابة</summary><div>' '<div><div>'
mut no-referrerpolicy ' referrerpolicy="strict-origin-when-cross-origin"' ''
mut cta-gone 'href="https://youtube.com/@JessicaEduEG"' 'href="#"'
mut origin-label-gone '<small class="tag">[^<]*</small>' ''
mut sentence-inline 'class="ex"' 'class="x"'
mut sentence-plain '<span dir="ltr" class="ex">' '<span dir="ltr">'
mut qrow-gone '<div class="qrow">' '<div>'
mut order-swap '<h2>هتعرف إيه' '<h2>جرّب بنفسك'
mut ai-line '<h2>الخلاصة' '<h2>الخلاصة AI'
mut bad-canonical 'articles/fixture-lesson/">\n<link rel="icon"' 'articles/other/"><link rel="icon"'
mut inline-script '<h2>الخلاصة' '<script>x()</script><h2>الخلاصة'
mut no-meta-desc 'name="description" content="[^"]*"' 'name="description" content="قصير"'
mut print-css-gone '@media print' '@media scream'
mut print-button-gone 'class="printbtn"' 'class="prnt"'
mut print-js-mutated 'beforeprint' 'beforepr1nt'
mut print-js-deleted '<script>\(function\(\)\{var b=document.*?</script>' ''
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
rm -rf "$T"; [ $bad = 0 ] && echo "ALL PASS" || { echo "FAILURES"; exit 1; }
