#!/usr/bin/env python3
"""Generate /articles/<slug>/ pages from scripts/articles/data/<slug>.json
(one file per lesson), plus /articles/ hub and grade hubs.
Usage: build_articles.py [--data DIR] [--out DIR] [--hubs-only | --index-only]
Custom data requires an isolated --out. Full builds include the Primary 1 hub."""
import argparse, json, glob, os, re, sys, html as H, subprocess
from urllib.parse import quote, urljoin
from pathlib import Path

import build_p1
BASE = 'https://bishoynabilanis.github.io/jessica'
FB = 'https://www.facebook.com/people/%D8%AC%D9%8A%D8%B3%D9%8A%D9%83%D8%A7-%D9%85%D8%B0%D8%A7%D9%83%D8%B1%D8%A9-%D9%83%D8%AA%D8%A8-%D9%88%D8%B2%D8%A7%D8%B1%D8%A9-%D8%A7%D9%84%D8%AA%D8%B1%D8%A8%D9%8A%D8%A9-%D9%88%D8%A7%D9%84%D8%AA%D8%B9%D9%84%D9%8A%D9%85/61597390977074/'
# Paths resolve from this file, not the caller's working directory: a build run from another
# directory must produce the same pages as one run from the repo root.
REPO_ROOT = Path(__file__).resolve().parents[2]
ISO_TZ = re.compile(r'^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:[+-]\d{2}:\d{2}|Z)$')
SAFE = re.compile(r'^[A-Za-z0-9_-]+$')
REQ = ['slug','video_id','title','grade','term','unit','lesson','upload_date','meta_description','goals','think_first','steps',
       'common_mistake_html','practice','self_explain_html','self_explain_answer','summary','speaking_html','source_html','link_labels','cta','prev','next','pages']
MAX_PRACTICE = 7  # default is 3-5; up to 7 when the book's exercises warrant it (Ibrahim gate, Dec 6). Never raise past 7.
GRADE_NUM = {'رابعة ابتدائي': 4, 'خامسة ابتدائي': 5, 'أولى إعدادي': 7, 'تانية إعدادي': 8, 'تالتة إعدادي': 9}
# The term-review page each grade has, the same four the watch pages already
# link (generate-watch.mjs keeps its own copy keyed by the same grade numbers).
# A grade missing here has no review page, so its articles name none.
REVIEW_T1 = {1: 'review-t1-primary-1', 7: 'review-t1-prep-1', 8: 'review-t1-prep-2', 9: 'review-t1-prep-3'}
# Which YouTube thumbnail size each article video really has, recorded once by
# scripts/og-image-variants.mjs. The builder never calls the network: `npm run
# content` has to work offline, and a size YouTube does not have answers with a
# 1 KB placeholder rather than an error (idea 261).
OG_VARIANTS_FILE = REPO_ROOT / 'scripts' / 'og-image-variants.json'
OG_VARIANTS = json.loads(OG_VARIANTS_FILE.read_text(encoding='utf-8')) if OG_VARIANTS_FILE.exists() else {}
OG_FALLBACK = {'file': 'hqdefault', 'width': 480, 'height': 360}

def watch_lesson_map():
    """(grade, unit, lesson) -> watch slug, read from the watch data.

    The slug is never derived from the article slug: p2-* is Prep 2 in
    /articles/ and Primary 2 in /watch/, so a string copy would send a reader
    to another grade's lesson. Entries are matched on the numbers only.
    """
    out = {}
    try:
        raw = subprocess.run(
            ['node', '-e', 'import("./scripts/watch-videos-data.mjs").then(m=>console.log(JSON.stringify('
             'm.VIDEOS.filter(v=>v.subject==="english").map(v=>[v.grade,v.unit,v.lesson,v.id,v.uploadDate,v.durationSec]))))'],
            capture_output=True, text=True, check=True).stdout
        for grade, unit, lesson, wid, uploaded, dur in json.loads(raw):
            out[(int(grade), int(unit), int(lesson))] = (wid, uploaded, dur)
    except Exception:
        return {}
    return out

WATCH_BY_LESSON = watch_lesson_map()


def watch_upload_date(d):
    """The lesson video's own upload instant, from the watch data.

    The article's own upload_date is minute-precision, and the watch page's
    VideoObject already carries the exact second, so the two disagreed on the
    same lesson. One source: the watch entry wins whenever the lesson has one.
    """
    hit = WATCH_BY_LESSON.get((GRADE_NUM.get(d['grade']), d['unit'], d['lesson']))
    return hit[1] if hit else None


def watch_duration(d):
    """The lesson video's own length as an ISO 8601 duration, from the watch data.

    Only a real durationSec counts: a lesson without one keeps no duration in
    its VideoObject rather than a made-up number.
    """
    hit = WATCH_BY_LESSON.get((GRADE_NUM.get(d['grade']), d['unit'], d['lesson']))
    dur = hit[2] if hit else None
    if not isinstance(dur, int) or isinstance(dur, bool) or dur <= 0:
        return None
    h, rem = divmod(dur, 3600)
    m, sec = divmod(rem, 60)
    return 'PT%s%dM%dS' % ('%dH' % h if h else '', m, sec)


def watch_id(grade, unit, lesson):
    hit = WATCH_BY_LESSON.get((grade, unit, lesson))
    return hit[0] if hit else None
ALLOWED = {'span','b','i','em','strong','p','ul','ol','li','br','table','thead','tbody','tr','th','td'}
CSS = ("body{margin:0;font:18px/1.9 system-ui,'Noto Naskh Arabic',sans-serif;background:#fffaf2;color:#222}"
 "main{max-width:760px;margin:0 auto;padding:16px}h1{font-size:26px;line-height:1.5}h1>span[dir=ltr]{display:block;text-align:right}.chapter{font-weight:700;color:#0a5b50;margin:6px 0 0}h2{font-size:21px;margin-top:28px}h3{font-size:18px}"
 "[dir=ltr]{unicode-bidi:isolate}table{border-collapse:collapse;display:block;overflow-x:auto;max-width:100%}th,td{border:1px solid #ddd;padding:6px 8px;font-size:15px;vertical-align:top}"
 "iframe{width:100%;aspect-ratio:16/9;border:0;border-radius:12px}details{background:#fff;border:1px solid #eee;border-radius:10px;padding:10px 14px;margin:8px 0}"
 "summary{min-height:44px;display:flex;align-items:center;cursor:pointer}a{color:#0a58ca}nav.pn a,.cta a{display:inline-block;min-height:44px;line-height:44px;padding:0 8px}"
 "/* the review and playlist lines are links too: same 44px touch target as the rest (idea 339 review) */"
 ".term-review a,a.term-review,.grade-playlist a,a.grade-playlist{display:inline-flex;align-items:center;min-height:44px;padding:11px 8px}"
 ".ex{display:block;text-align:left;margin:4px 0}.qrow{display:flex;gap:8px;align-items:baseline}.qrow>div{flex:1;min-width:0}.tag{display:block;width:fit-content;margin-bottom:4px;background:#eef;border-radius:6px;padding:0 6px;font-size:14px}.badge{display:block;width:fit-content;margin:6px 0 0;font-size:14px;background:#ffe3a3;border-radius:8px;padding:2px 8px}.printbtn{min-height:44px;padding:0 16px;border-radius:10px;border:1px solid #0a58ca;background:#fff;color:#0a58ca;font:inherit;cursor:pointer}@media print{nav,.cta,iframe,.printbtn{display:none}body{font-size:20px;background:#fff}main{max-width:none}th,td{border:1px solid #000}}"
 ".skip{position:absolute;top:-70px;right:0;background:#0b7d6e;color:#fff;padding:10px 18px;border-radius:0 0 12px 12px;z-index:9}.skip:focus{top:0}"
 ".pubdate{color:#6b7280;font-size:15px;white-space:nowrap}.pubdate time{font-variant-numeric:normal}"
 ".share a,a.share{display:inline-flex;align-items:center;min-height:44px;padding:0 14px;border:1px solid #0b7d6e;border-radius:10px;color:#0b7d6e;text-decoration:none;margin-inline-start:6px}"
 # One lesson per row, with air between them: on a phone the date and the video button
 # sit under the title, and without a gap the date reads as belonging to the next lesson.
 "ul.hub-links{list-style:none;padding:0}ul.hub-links>li{padding:12px 0;border-top:1px solid #e7e2d8}"
 "ul.hub-links>li:first-child{border-top:0;padding-top:4px}")
PRINT_BTN='<p><button type="button" class="printbtn">اطبع المقال بالإجابات</button></p>'
SHARE_TXT='شارك على واتساب'
SHARE_FB_TXT='شارك على فيسبوك'
PRINT_JS = ('<script>(function(){var b=document.querySelector(".printbtn");'
 'if(b){b.addEventListener("click",function(){window.print();});}'
 'window.addEventListener("beforeprint",function(){document.querySelectorAll("details:not([open])").forEach(function(d){d.open=true;d.setAttribute("data-pp","1");});});'
 'window.addEventListener("afterprint",function(){document.querySelectorAll("details[data-pp]").forEach(function(d){d.open=false;d.removeAttribute("data-pp");});});})();</script>')
def e(s): return H.escape(str(s), quote=True)


def bdi(s):
    """Escape a title and isolate its Latin runs, character by character, so a trailing
    «!» or «?» stays on the English side while every Arabic character stays in the
    paragraph direction. A title like «… | Unit 5 Lesson 6 | Come, Explore with Us!» is
    Arabic with an English tail: without isolation the neutral «!» takes the paragraph
    direction and lands at the wrong end of the line.

    Only Latin letters, the digits and spaces stuck to them, and their own punctuation
    go inside the island. A separator between two Latin segments («Unit 1 | The School
    Garden Project») stays inside, because splitting there made the paragraph reorder
    the segments. Anything Arabic-led stays outside: inside dir="ltr" a page range flips
    («ص 37–36») and the brackets of «(تالتة إعدادي)» turn around (Yasser on #450).

    The lesson number is part of the English stretch even when it trails the last Latin
    letter («Unit 3 Lesson 1»): an island that stopped at the «n» left the «1» behind
    and the row read «1 Unit 3 Lesson» (Ibrahim on #7543d4c).
    """
    text = str(s)
    out, pos = [], 0
    for m in re.finditer(r'[^\u0600-\u06FF\u0750-\u077F\uFB50-\uFDFF\uFE70-\uFEFF]+', text):
        chunk = m.group(0)
        out.append(e(text[pos:m.start()]))
        pos = m.end()
        latin = list(re.finditer(r'[A-Za-z]', chunk))
        if not latin:
            out.append(e(chunk))
            continue
        a, b = latin[0].start(), latin[-1].end()
        # Take the digits and spaces glued to the stretch on both sides, so the lesson
        # number travels with the English it belongs to.
        lead = re.search(r'[\s0-9]*$', chunk[:a])
        a -= len(lead.group(0))
        while a < b and chunk[a] == ' ':
            a += 1
        trail = re.match(r'[\s0-9]*', chunk[b:])
        b += len(trail.group(0))
        # A «!», «?» or «.» written straight after the stretch is part of the English
        # sentence; anything else at the edge belongs to the Arabic around it.
        punct = re.match(r'[!?.]+', chunk[b:])
        if punct:
            b += punct.end()
        while b > a and chunk[b - 1] == ' ':
            b -= 1
        if b <= a:
            out.append(e(chunk))
            continue
        out.append(e(chunk[:a]) + '<bdi dir="ltr">' + e(chunk[a:b]) + '</bdi>' + e(chunk[b:]))
    out.append(e(text[pos:]))
    return ''.join(out)


def safe_html(s, where):
    """Data HTML is trusted repo content but still limited to a small tag set, no attributes except dir/colspan."""
    for m in re.finditer(r'<(/?)([A-Za-z0-9]+)([^>]*)>', s):
        tag, attrs = m.group(2).lower(), m.group(3).strip()
        if tag not in ALLOWED: raise SystemExit('%s: tag <%s> not allowed' % (where, tag))
        if m.group(1) == '/' and attrs: raise SystemExit('%s: attributes on closing tag' % where)
        if attrs and not re.fullmatch(r'(?:(?:dir="ltr"|colspan="\d")\s*)+', attrs): raise SystemExit('%s: attribute not allowed in <%s %s>' % (where, tag, attrs))
    if re.search(r'<[^>]*$', s) or '<!--' in s: raise SystemExit('%s: malformed html' % where)
    return s
def lang_en(h):
    'English runs get lang=en so assistive tech and translate tools read them right.'
    return h.replace('<span dir="ltr">', '<span dir="ltr" lang="en">')
def ex(s):
    """English runs of 4+ words (sentences, examples) get their own ltr line so RTL never scrambles them; short terms stay inline.
    Wrapping brackets and closing punctuation travel with the run so none is stranded on its own line."""
    def f(m):
        if len(m.group(2).split()) < 4: return m.group(0)
        return '<span dir="ltr" lang="en" class="ex">%s%s%s</span>' % (m.group(1), m.group(2), m.group(3))
    return re.sub(r'(\(?)<span dir="ltr">([^<]*)</span>(\)?[.:!?؟]?)', f, s)
def jld(o): return '<script type="application/ld+json">\n%s\n</script>' % json.dumps(o, ensure_ascii=False, indent=2).replace('<', '\\u003c')
def det(summary, body): return '<details><summary>%s</summary><div>%s</div></details>' % (e(summary), ex(body))
def validate(d, fn):
    miss = [k for k in REQ if k not in d]
    if miss: raise SystemExit('%s: missing %s' % (fn, miss))
    if not SAFE.match(d['slug']) or not SAFE.match(d['video_id']): raise SystemExit('%s: unsafe id' % fn)
    if not ISO_TZ.match(d['upload_date']): raise SystemExit('%s: upload_date needs full ISO with timezone' % fn)
    if d.get('dateModified') and not re.match(r'^\d{4}-\d{2}-\d{2}$', d['dateModified']): raise SystemExit('%s: dateModified must be YYYY-MM-DD' % fn)
    if not 120 <= len(d['meta_description']) <= 160: raise SystemExit('%s: meta_description must be 120-160 chars (%d)' % (fn, len(d['meta_description'])))
    if d['grade'] not in GRADE_NUM: raise SystemExit('%s: unknown grade %r' % (fn, d['grade']))
    if not 3 <= len(d['practice']) <= MAX_PRACTICE: raise SystemExit('%s: practice needs 3-%d questions' % (fn, MAX_PRACTICE))
    if len(d['summary']) != 3: raise SystemExit('%s: summary needs 3 lines' % fn)
    if not d['steps']: raise SystemExit('%s: steps empty' % fn)
    for st in d['steps']:
        for k in ('title','explain_html','worked_html','complete_html','complete_answer'):
            if k not in st: raise SystemExit('%s: step missing %s' % (fn, k))
    for k in ('hub','all','prev','next'):
        if k not in d['link_labels']: raise SystemExit('%s: link_labels.%s missing' % (fn, k))
    if os.path.basename(fn) != d['slug'] + '.json': raise SystemExit('%s: filename must match slug' % fn)
    for k in ('goals','summary'):
        for x in d[k]: safe_html(x, fn + ':' + k)
    for k in ('think_first','common_mistake_html','self_explain_html','speaking_html','source_html'): safe_html(d[k], fn + ':' + k)
    for st in d['steps']:
        for k in ('explain_html','worked_html','complete_html'): safe_html(st[k], fn + ':step')
        if st['complete_answer'] is None:
            if st['complete_html']: raise SystemExit('%s: step has a question but no answer' % fn)
        else: safe_html(st['complete_answer']['answer_html'], fn + ':step answer')
    items = list(d['practice']) + (d['listening_check']['items'] if d.get('listening_check') else [])
    for q in items:
        safe_html(q['q_html'], fn + ':practice'); safe_html(q['answer']['answer_html'], fn + ':practice answer')
        if q.get('origin') not in ('book', 'own') or not q.get('origin_label'): raise SystemExit('%s: every exercise needs origin book|own and origin_label' % fn)
    if d.get('listening_check'):
        safe_html(d['listening_check']['intro_html'], fn + ':listening intro')
        if not d['listening_check']['items']: raise SystemExit('%s: listening_check has no items' % fn)
    if d.get('note_html'): safe_html(d['note_html'], fn + ':note')
    safe_html(d['self_explain_answer']['answer_html'], fn + ':self answer'); safe_html(d['cta']['text_html'], fn + ':cta')
    for u in (d['cta']['app_url'], d['cta']['channel_url']):
        if not u.startswith('https://'): raise SystemExit('%s: cta url must be https' % fn)
def url(slug): return '%s/articles/%s/' % (BASE, slug)
def h1_title(t):
    """Same text as the title; the leading English run is isolated ltr so RTL wrapping stays clean."""
    m = re.match(r"^([A-Za-z0-9][A-Za-z0-9 '’:,.!?\-]*?)( \||$| (?=[^\x00-\x7f]))", t)
    if not m: return e(t)
    if m.group(2) == ' ' or not m.group(2).strip() and m.group(2):
        return '<span dir="ltr">%s</span>%s' % (e(t[:m.end(1)]), e(t[m.end(1):]))
    return '<span dir="ltr">%s</span>%s' % (e(t[:m.end(2)].rstrip() if m.group(2).strip() else t[:m.end(1)]), e(t[m.end(2):]))
def chapter_line(d):
    """The two School Garden lessons share a video title; this keeps the chapter visible under the heading."""
    label = d.get('chapter_label')
    return ('<p class="chapter">%s</p>\n' % e(label)) if label else ''

_SHALLOW_BY_CWD = {}
def is_shallow_repo():
    """True when git can only see grafted history, which makes every file's date a lie."""
    cwd = os.getcwd()
    if cwd not in _SHALLOW_BY_CWD:
        try:
            out = subprocess.run(['git', 'rev-parse', '--is-shallow-repository'], capture_output=True, text=True).stdout.strip()
            _SHALLOW_BY_CWD[cwd] = (out == 'true')
        except Exception:
            _SHALLOW_BY_CWD[cwd] = False
    return _SHALLOW_BY_CWD[cwd]

def content_date(d):
    if d.get('dateModified'): return d['dateModified']
    # A shallow clone answers `git log` from the grafted history, so every file comes
    # back with the same date. generate-features.mjs treats that as no answer and
    # returns null; here it would be written straight into the page, so refuse loudly
    # instead of publishing a date nobody can stand behind. Fix the checkout, not this.
    if is_shallow_repo():
        raise SystemExit('build_articles: refusing to derive dates from a shallow clone; check out with fetch-depth: 0')
    try:
        out = subprocess.run(['git', 'log', '-1', '--format=%cs', '--', d.get('_file', '')], capture_output=True, text=True).stdout.strip()
        if re.match(r'^\d{4}-\d{2}-\d{2}$', out): return out
    except Exception: pass
    return d['upload_date'][:10]

def _words(s):
    return len(re.sub(r'<[^>]+>', ' ', str(s)).split())
def word_count(d):
    """Words in the article body (HTML stripped): goals, think_first, steps, note, listening_check,
    common_mistake, practice, self_explain, speaking, summary."""
    n = sum(_words(x) for x in d['goals']) + _words(d['think_first'])
    for st in d['steps']:
        n += _words(st['title']) + _words(st['explain_html']) + _words(st['worked_html']) + _words(st['complete_html'])
        if st['complete_answer']: n += _words(st['complete_answer']['answer_html'])
    if d.get('note_html'): n += _words(d['note_html'])
    lc = d.get('listening_check')
    if lc:
        n += _words(lc['intro_html'])
        for q in lc['items']: n += _words(q['q_html']) + _words(q['answer']['answer_html'])
    n += _words(d['common_mistake_html'])
    for q in d['practice']: n += _words(q['q_html']) + _words(q['answer']['answer_html'])
    n += _words(d['self_explain_html']) + _words(d['self_explain_answer']['answer_html']) + _words(d['speaking_html'])
    return n + sum(_words(x) for x in d['summary'])
def reading_minutes(d):
    return max(1, -(-word_count(d) // 120))  # ~120 Arabic words a minute, rounded up
QUIZ_SLUG = {1: 'primary-1', 2: 'primary-2', 3: 'primary-3', 4: 'primary-4', 5: 'primary-5',
             6: 'primary-6', 7: 'prep-1', 8: 'prep-2', 9: 'prep-3'}

# Grades whose ordered guide exists on /learn/ as its own collection page.
LEARN_COLLECTION = {5: 'prim5-english-t1', 9: 'prep3-english-t1'}

def learn_link(grade):
    """One line to the ordered guide on /learn/. A grade with a collection links it
    directly; every other grade links the /learn/ hub, which lists them all."""
    slug = LEARN_COLLECTION.get(grade)
    if slug and (REPO_ROOT / ('public/learn/%s/index.html' % slug)).exists():
        return ('<p class="learn-link"><a href="../../learn/%s/">شوف دروس الصف مرتّبة درس ورا درس</a></p>\n' % slug)
    return '<p class="learn-link"><a href="../../learn/">شوف الشروحات مرتّبة بالصف والترم</a></p>\n'


# The four term-review pages that exist on disk, by grade (idea 317). The lesson
# pages and /watch/ already linked them; the grade hubs, which are what search
# lands on during exam season, did not.
REVIEW_PAGE = {1: 'review-t1-primary-1', 7: 'review-t1-prep-1', 8: 'review-t1-prep-2', 9: 'review-t1-prep-3'}


def term_review_link(grade, grade_ar):
    """The same term-review line the lesson pages carry, linked from a grade hub.

    Only for a grade whose review page is actually built, so the hub never points
    at a page that is not there.
    """
    slug = REVIEW_PAGE.get(grade)
    if not slug or not (REPO_ROOT / ('public/articles/%s/index.html' % slug)).exists():
        return ''
    return ('<p class="term-review"><a href="../../articles/%s/">'
            'مراجعة إنجليزي الصف %s للترم الأول</a></p>\n' % (slug, e(grade_ar)))


def quiz_link(grade, grade_ar):
    """The grade's 60-second quiz, linked only when that page was actually built.

    Used by the grade hubs only. A lesson page carries no quiz CTA: the grade quizzes are
    maths and a lesson page teaches English, so the line read as a quiz about the lesson
    and landed a child on arithmetic (main, 2026-12-30). The quiz index lists every grade.
    """
    slug = QUIZ_SLUG.get(grade)
    if not slug or not (REPO_ROOT / ('public/welcome/quiz/%s/index.html' % slug)).exists():
        return ''
    return ('<p class="quiz-link"><a href="../../welcome/quiz/%s/">جرّب اختبار رياضيات %s في ٦٠ ثانية</a></p>\n'
            % (slug, e(grade_ar)))


# Each grade's index page on the Jessica blog, built from the blog's own posts
# (main, 2026-12-30). A site grade hub links it so the two properties point at
# each other; a grade without a blog page names none.
BLOG_GRADE_PAGE = {
    1: 'blog-page_793',   # أولى ابتدائي
    4: 'blog-page_755',   # رابعة ابتدائي
    5: 'blog-page_341',   # خامسة ابتدائي
    7: 'blog-page_30',    # أولى إعدادي
    8: 'blog-page_142',   # تانية إعدادي
    9: 'blog-page',       # تالتة إعدادي
}


def blog_grade_link(grade, grade_ar):
    slug = BLOG_GRADE_PAGE.get(grade)
    if not slug:
        return ''
    return ('<p class="blog-grade"><a href="https://jessica-edu-eg.blogspot.com/p/%s.html">'
            'كل دروس %s على المدونة</a></p>\n' % (slug, e(grade_ar)))


# The seven lessons Search Console reports as «Crawled - currently not indexed» (2 Jan
# 2027). They get one extra footer line to the grade's subject page and the /learn/
# hub, because those are the pages Google already indexes for this site. Scoped to the
# seven on purpose: a footer change on all 139 lesson pages would move every article's
# sitemap lastmod for a link most of them already have elsewhere.
SUBJECT_LINK_SLUGS = {
    'p4-t1-u2-l1', 'p4-t1-u2-l2', 'p4-t1-u2-l3', 'p4-t1-u2-l4', 'p4-t1-u2-l5',
    'p2-t1-u1-l4', 'p2-t1-u1-l6',
}


def page(d, titles):
    hit = WATCH_BY_LESSON.get((GRADE_NUM.get(d['grade']), d['unit'], d['lesson']))
    watch_slug = hit[0] if hit else None
    watch_link = ('<p class="box"><a href="%s/watch/%s/">صفحة الدرس على Jessica</a></p>\n'
                  % (BASE, watch_slug)) if watch_slug else ''

    s = d['slug']; g = GRADE_NUM[d['grade']]; L = d['link_labels']; nav = []
    review_slug = REVIEW_T1.get(g) if d['term'] == 1 else None
    review_link = ('<p class="term-review"><a href="../%s/">مراجعة إنجليزي الصف %s للترم الأول</a></p>\n'
                   % (review_slug, e(d['grade']))) if review_slug else ''
    if d['next']: nav.append('<a rel="next" href="../%s/">%s: %s</a>' % (d['next'], e(L['next']), e(titles.get(d['next'], d['next']))))
    if d['prev']: nav.append('<a rel="prev" href="../%s/">%s: %s</a>' % (d['prev'], e(L['prev']), e(titles.get(d['prev'], d['prev']))))
    LEARN_HUB = {5: 'prim5-english-t1', 9: 'prep3-english-t1'}
    if d['term'] == 1 and g in LEARN_HUB:
        nav.append('<a href="../../learn/%s/">شوف كل دروس الصف بالترتيب</a>' % LEARN_HUB[g])
    quiz = ''  # no maths quiz CTA on a lesson page (main, 2026-12-30)
    nav.append('<a href="../grade-%d/">%s</a>' % (g, e(L['hub'])))
    nav.append('<a href="../">%s</a>' % e(L['all']))
    article = {"@context":"https://schema.org","@type":"Article","headline":d['title'],"description":d['meta_description'],
      "inLanguage":"ar","datePublished":d['upload_date'],"dateModified":content_date(d),"wordCount":word_count(d),"timeRequired":"PT%dM" % reading_minutes(d),"mainEntityOfPage":url(s),"educationalLevel":d['grade'],
      "isAccessibleForFree":True,"publisher":{"@type":"Organization","name":"Jessica جيسيكا","url":BASE+"/"},
      "image":["https://i.ytimg.com/vi/%s/hqdefault.jpg" % d['video_id']],
      "author":{"@type":"Organization","name":"Jessica جيسيكا","url":BASE+"/"}}
    video = {"@context":"https://schema.org","@type":"VideoObject","name":d['title'],"description":d['meta_description'],
      "thumbnailUrl":["https://i.ytimg.com/vi/%s/maxresdefault.jpg" % d['video_id']],"uploadDate":watch_upload_date(d) or d.get('video_upload_date') or d['upload_date']}
    vdur = watch_duration(d)
    if vdur:
        video["duration"] = vdur
    video.update({"embedUrl":"https://www.youtube-nocookie.com/embed/"+d['video_id'],"contentUrl":"https://www.youtube.com/watch?v="+d['video_id'],
      "inLanguage":"ar","isFamilyFriendly":True})
    crumbs = {"@context":"https://schema.org","@type":"BreadcrumbList","itemListElement":[
      {"@type":"ListItem","position":1,"name":"Jessica جيسيكا","item":BASE+"/"},
      {"@type":"ListItem","position":2,"name":L['all'],"item":BASE+"/articles/"},
      {"@type":"ListItem","position":3,"name":d['grade'],"item":"%s/articles/grade-%d/" % (BASE, g)},
      {"@type":"ListItem","position":4,"name":d['title'],"item":url(s)}]}
    steps = ''.join('<h3>%s</h3>%s%s%s%s' % (e(st['title']), ex(st['explain_html']), ex(st['worked_html']), ex(st['complete_html']),
        det(st['complete_answer']['summary'], st['complete_answer']['answer_html']) if st['complete_answer'] else '') for st in d['steps'])
    prac = ''.join(
        '<div class="q"><small class="tag">%s</small><div class="qrow"><b dir="ltr">%d.</b><div>%s</div></div>%s</div>' % (e(q['origin_label']), i + 1, ex(q['q_html']), det(q['answer']['summary'], q['answer']['answer_html'])) for i, q in enumerate(d['practice']))
    lc = d.get('listening_check')
    listen = '' if not lc else '<h2>%s</h2><p>%s</p>%s\n' % (e(lc['title']), ex(lc['intro_html']), ''.join(
        '<div class="q"><small class="tag">%s</small><div class="qrow"><b dir="ltr">%d.</b><div>%s</div></div>%s</div>' % (e(q['origin_label']), i + 1, ex(q['q_html']), det(q['answer']['summary'], q['answer']['answer_html'])) for i, q in enumerate(lc['items'])))
    note = ex(d.get('note_html') or '')
    # A parent's questions about the lesson, answered from the lesson's own content.
    # Rendered as <details> so the article stays scannable, and declared as FAQPage so a
    # search engine reads the same pairs the reader does.
    faq_pairs = [(x['q'], x['a']) for x in (d.get('faq') or []) if x.get('q') and x.get('a')]
    faq_html = ''
    if faq_pairs:
        faq_html = ('<h2>أسئلة شائعة</h2>\n'
                    + ''.join('<details><summary>%s</summary><div><p>%s</p></div></details>\n' % (e(q), e(a))
                              for q, a in faq_pairs))
    faq_json = ({'@context': 'https://schema.org', '@type': 'FAQPage',
                 'mainEntity': [{'@type': 'Question', 'name': q,
                                 'acceptedAnswer': {'@type': 'Answer', 'text': a}} for q, a in faq_pairs]}
                if faq_pairs else None)
    c = d['cta']
    # The article already links its own /watch/ lesson and its grade hub, but it never
    # linked the grade's subject page — the indexed page that carries the ministry books,
    # the review and the video list.
    subj = QUIZ_SLUG.get(g)
    learn_extra = '' if (d['term'] == 1 and g in LEARN_HUB) else ' · <a href="../../learn/">كل الدروس مرتبة بالصف والترم</a>'
    subject_line = ''
    if s in SUBJECT_LINK_SLUGS and subj:
        subject_line = ('<p class="subject-link"><a href="../../welcome/grades/%s/english/">إنجليزي %s: كتب الوزارة والمراجعة</a>%s</p>\n'
                        % (subj, e(d['grade']), learn_extra))
    cta = '%s <a href="%s">التطبيق</a> · <a href="%s">القناة</a> · <a href="%s">فيسبوك</a>' % (c['text_html'], e(c['app_url']), e(c['channel_url']), FB)
    # Open Graph wants the same dates the page already declares in its JSON-LD:
    # article:published_time mirrors datePublished, and article:modified_time is added
    # only for a page that carries a dateModified (idea 253).
    art_time_meta = '<meta property="article:published_time" content="%s">' % e(article['datePublished'])
    if article.get('dateModified'):
        art_time_meta += '<meta property="article:modified_time" content="%s">' % e(article['dateModified'])
    # Open Graph: the biggest picture the video has, and how big it is. ogp.me makes
    # og:image:width, og:image:height and og:image:alt official properties, and says a
    # page that sets og:image should set og:image:alt (idea 261).
    variant = OG_VARIANTS.get(d['video_id']) or OG_FALLBACK
    og_image = 'https://i.ytimg.com/vi/%s/%s.jpg' % (d['video_id'], variant['file'])
    article['image'] = [og_image]
    og_img_meta = ('<meta property="og:image" content="%s"><meta property="og:image:width" content="%d">'
                   '<meta property="og:image:height" content="%d"><meta property="og:image:alt" content="%s">') % (
        og_image, variant['width'], variant['height'], e(d['title']))
    # The page's structured data, one block per line, and no blank line when a block is
    # absent: an empty slot here would rewrite every article page's bytes and move its
    # sitemap lastmod for nothing.
    head_jsonld = '\n'.join(x for x in (jld(article), jld(video), jld(crumbs),
                                        jld(faq_json) if faq_json else '') if x) + '\n'
    html_page = ('<!doctype html>\n<html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">\n<meta name="robots" content="index,follow,max-image-preview:large">\n'
      '<title>%s</title>\n<meta name="description" content="%s">\n<link rel="canonical" href="%s">\n<link rel="alternate" type="application/rss+xml" title="Jessica — أحدث الدروس والمقالات" href="https://bishoynabilanis.github.io/jessica/welcome/feed.xml">\n'
      '<link rel="icon" href="../../icons/icon.svg" type="image/svg+xml">\n<link rel="apple-touch-icon" href="../../icons/icon-192.png">\n<meta name="theme-color" content="#05070f">\n'
      '<meta property="og:title" content="%s"><meta property="og:description" content="%s"><meta property="og:url" content="%s"><meta property="og:type" content="article">\n%s%s<meta name="twitter:card" content="summary_large_image">\n<style>%s</style>\n%s</head><body><a class="skip" href="#main">تخطَّ إلى الشرح</a><main id="main">\n'
      '<nav aria-label="breadcrumb"><a href="../../">Jessica جيسيكا</a> › <a href="../">%s</a> › <a href="../grade-%d/">%s</a></nav>\n'
      '<h1>%s<span class="badge">%s · ترم %d · وحدة %d · درس %d</span></h1>\n'
      '%s'
      '<p class="rt">⏱ قراءة حوالي %d دقايق</p>\n'
      '<p><button type="button" class="printbtn">اطبع المقال بالإجابات</button></p>\n'
      '<iframe src="https://www.youtube-nocookie.com/embed/%s" title="%s" loading="lazy" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe>\n'
      '<p><a href="https://www.youtube.com/watch?v=%s">شاهد الفيديو على يوتيوب</a></p>\n%s'
      '<h2>هتعرف إيه</h2><ul>%s</ul>\n<h2>فكّر الأول</h2><p>%s</p>\n'
      '<h2>الشرح خطوة خطوة</h2>%s%s\n%s<h2>غلطة شائعة</h2>%s\n'
      '<h2>جرّب بنفسك</h2>%s\n<h2>اتأكد إنك فهمت</h2>%s%s\n<h2>اتكلم مع زميلك</h2>%s\n<h2>الخلاصة</h2><ol>%s</ol>\n%s'
      '<nav class="pn" aria-label="التنقل بين الدروس">%s</nav>\n<p>المصدر: %s</p>\n'
      '<p class="cta">%s</p>\n%s<p class="blog"><a href="https://jessica-edu-eg.blogspot.com/">المدونة: نفس الشرح مكتوب</a> · <a href="../../welcome/install/">ثبّت جيسيكا على جهازك</a></p>\n' + PRINT_JS + '\n</main></body></html>\n') % (
      e(d['title']), e(d['meta_description']), url(s), e(d['title']), e(d['meta_description']), url(s), art_time_meta, og_img_meta, CSS, head_jsonld,
      e(L['all']), g, e(d['grade']), h1_title(d['title']), e(d['grade']), d['term'], d['unit'], d['lesson'], chapter_line(d), reading_minutes(d), d['video_id'], e(d['title']), d['video_id'], watch_link + review_link + quiz,
      ''.join('<li>%s</li>' % ex(x) for x in d['goals']), ex(d['think_first']), steps, note, listen, ex(d['common_mistake_html']),
      prac, ex(d['self_explain_html']), det(d['self_explain_answer']['summary'], d['self_explain_answer']['answer_html']), ex(d['speaking_html']),
      ''.join('<li>%s</li>' % ex(x) for x in d['summary']), faq_html, ' '.join(nav), d['source_html'], cta, subject_line)
    share = 'https://wa.me/?text=' + quote(d['title'] + ' ' + url(s), safe='')
    share_fb = 'https://www.facebook.com/sharer/sharer.php?u=' + quote(url(s), safe='')
    html_page = html_page.replace(PRINT_BTN, PRINT_BTN[:-4] + ' <a class="share" href="%s" target="_blank" rel="noopener">%s</a>'
                                ' <a class="share share-fb" href="%s" target="_blank" rel="noopener">%s</a></p>'
                                % (share, SHARE_TXT, share_fb, SHARE_FB_TXT), 1)
    # The page told Google its date in JSON-LD and told the reader nothing: 138 of 138
    # article pages carried no visible date at all. The line repeats the same
    # datePublished value, so the two cannot drift.
    rt_line = '<p class="rt">⏱ قراءة حوالي %d دقايق</p>\n' % reading_minutes(d)
    if rt_line in html_page and '<p class="pub">' not in html_page:
        pub_iso = d['upload_date'][:10]
        html_page = html_page.replace(rt_line, rt_line + '<p class="pub">نُشر في <time datetime="%s">%s</time></p>\n' % (pub_iso, arabic_date(pub_iso)), 1)
    return html_page
GRADE_EN = {1: 'Primary 1', 4: 'Primary 4', 5: 'Primary 5', 7: 'Prep 1', 8: 'Prep 2', 9: 'Prep 3'}
SEARCH_FORM = ('<section id="article-search" role="search" aria-label="البحث في المقالات / Search articles" hidden>'
  '<label for="article-query">ابحث في المقالات <span lang="en" dir="ltr">/ Search articles</span></label>'
  '<input id="article-query" type="search" dir="auto" autocomplete="off" spellcheck="false" maxlength="120" aria-describedby="article-search-hint">'
  '<p id="article-search-hint">ابحث بالعنوان أو الصف أو الوحدة. <span lang="en" dir="ltr">Search by title, grade or unit.</span></p>'
  '<p id="article-search-status" role="status" aria-live="polite"></p><ul id="article-search-results" hidden></ul></section>'
  '<script src="search.js" type="module"></script>')
SEARCH_CSS = ('#article-search{margin:20px 0;padding:12px 16px;border:1px solid #ded9cf;border-radius:10px;background:#fff}'
  '#article-query{box-sizing:border-box;display:block;width:100%;min-height:44px;margin-top:6px;padding:6px 10px;font:inherit;border:1px solid #837f77;border-radius:6px}'
  '#article-search label{font-weight:600}#article-search-hint{font-size:.9em;margin:6px 0}#article-search-status:empty{margin:0}'
  '#article-search-results{padding-inline-start:20px;overflow-wrap:anywhere}')

AR_MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو',
             'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر']
LATEST_N = 10

AR_DIGITS = str.maketrans('0123456789', '٠١٢٣٤٥٦٧٨٩')

def arabic_date(iso):
    """2026-12-07 -> «٧ ديسمبر ٢٠٢٦»: the date the reader sees, in the same
    digits and month names the rest of the site uses."""
    y, m, d = iso[:10].split('-')
    return '%s %s %s' % (str(int(d)).translate(AR_DIGITS), AR_MONTHS[int(m) - 1], str(int(y)).translate(AR_DIGITS))


def published_dates(out):
    """slug -> the date its own article page declares in JSON-LD.

    Read back from the built pages instead of recomputed from the data: the p1
    pages are written by build_p1.py from its own source, and a hub that shows a
    date the article does not declare is worse than no date at all.
    """
    dates = {}
    try:
        names = os.listdir(out)
    except OSError:
        return dates
    for name in names:
        f = os.path.join(out, name, 'index.html')
        if not os.path.isfile(f):
            continue
        try:
            html = open(f, encoding='utf-8').read()
        except OSError:
            continue
        m = re.search(r'"datePublished"\s*:\s*"([^"]+)"', html)
        if m:
            dates[name] = m.group(1)[:10]
    return dates


def stamp(iso):
    """The one visible-date markup the whole site uses, so every surface agrees."""
    return '<span class="pubdate"><time datetime="%s">%s</time></span>' % (iso, arabic_date(iso))


def grade_latest_block(lessons, dates=None):
    """One row per grade carrying that grade's newest article.

    The «أحدث المقالات» block is ordered by the lesson video's publish date, so a
    grade whose lessons went up weeks ago never appears there however new its
    writing is: Grade 4 shipped five articles and the hub's front door had no link
    to any of them. This block guarantees every grade with articles is one click
    from the hub.
    """
    best = {}
    for d in lessons:
        # Pick by the date the row prints, not by dateModified: choosing on one date and
        # showing another left a grade row dated 7 December above rows dated 19 December
        # in the same block (Yasser on 3ed0f0a6). The data rule stays as the fallback for
        # a page whose date could not be read back.
        dt = (dates or {}).get(d['slug']) or d.get('dateModified') or (d.get('upload_date') or '')[:10]
        if not re.match(r'^\d{4}-\d{2}-\d{2}$', dt or ''):
            continue
        grade = GRADE_NUM.get(d['grade'])
        if not grade:
            continue
        row = (dt, d['slug'], d['title'], d['grade'])
        current = best.get(grade)
        if current is None or (row[0], row[1]) > (current[0], current[1]):
            best[grade] = row
    if not best:
        return ''
    rows = []
    for grade in sorted(best):
        _dt, slug, title, grade_ar = best[grade]
        shown = (dates or {}).get(slug)
        rows.append('<li class="hub-row"><a href="%s/">%s</a> %s <a href="grade-%d/" style="font-size:15px">افتح قسم %s</a></li>'
                    % (e(slug), bdi(title), stamp(shown) if shown else '', grade, e(grade_ar)))
    return ('<section id="per-grade" style="margin:24px 0;padding:14px 16px;border:1px solid #ded9cf;'
            'border-radius:10px;background:#fff"><h2 style="margin:0 0 8px;font-size:1.15em">'
            'أحدث مقال في كل صف</h2><ul style="list-style:none;padding:0;display:grid;gap:8px">%s</ul>'
            '</section>' % ''.join(rows))


def latest_block(lessons, n=LATEST_N, dates=None):
    """The newest dated articles, so the hub that advertises «أحدث الدروس والمقالات»
    actually shows some. The date is the same one the article's own dateModified uses."""
    dated = []
    for d in lessons:
        # Order by the date the row prints, not by dateModified: sorting on one date
        # and showing another left «أحدث المقالات» out of order (7 December above
        # 28 December, Ibrahim on #448). content_date stays the fallback for a page
        # whose date could not be read back.
        shown = (dates or {}).get(d['slug']) or content_date(d)
        if re.match(r'^\d{4}-\d{2}-\d{2}$', shown or ''):
            dated.append((shown, d['slug'], d['title'], d['grade']))
    dated.sort(key=lambda r: (r[0], r[1]), reverse=True)
    rows = []
    for dt, slug, title, grade in dated[:n]:
        shown = (dates or {}).get(slug)
        rows.append('<li class="hub-row"><a href="%s/">%s</a> %s <span style="color:#6b7280;font-size:15px;white-space:nowrap">%s</span></li>'
                    % (e(slug), bdi(title), stamp(shown) if shown else '', e(grade)))
    if not rows: return ''
    return ('<section id="latest" style="margin:24px 0;padding:14px 16px;border:1px solid #ded9cf;'
            'border-radius:10px;background:#fff"><h2 style="margin:0 0 8px;font-size:1.15em">أحدث المقالات</h2>'
            '<ul style="list-style:none;padding:0;display:grid;gap:8px">%s</ul>'
            '<p style="margin:8px 0 0;font-size:15px"><a href="../welcome/">صفحة الترحيب</a> · '
            '<a href="../welcome/feed.xml">تابع الجديد من الفيد</a></p></section>' % ''.join(rows))

def review_entries():
    """The four term-review pages, from the same data the pages are built from.

    The hub links them in its «مراجعة الترم الأول» line, so the search on the same
    page has to know them too (idea 260). They come from review_t1.json — the source
    build_review.py renders — so the index does not depend on which builder ran
    first (Yasser on #458), and the title is the page's own <h1>.
    """
    data = Path(__file__).resolve().parent / 'review_t1.json'
    if not data.exists():
        return []
    doc = json.loads(data.read_text(encoding='utf-8'))
    rows = []
    for page in doc.get('pages', []):
        slug = page.get('slug') or ''
        hub = page.get('grade_hub') or ''
        m = re.search(r'grade-(\d+)', hub) or re.search(r'primary-(\d+)', hub)
        title = (page.get('h1') or page.get('title') or '').strip()
        if not slug or not m or not title:
            continue
        grade = int(m.group(1))
        grade_ar = build_p1.G if grade == 1 else next(
            (ar for ar, num in GRADE_NUM.items() if num == grade), '')
        rows.append(dict(slug=slug, title=title, grade=grade, grade_ar=grade_ar,
                         grade_en=GRADE_EN[grade], unit=None, kind='review'))
    return rows


def article_index(out, lessons, lessons_p1, links, dates=None):
    entries = [dict(slug=d['slug'], title=f"{d['ta']} | {d['te']}", grade=1, grade_ar=build_p1.G,
                    grade_en=GRADE_EN[1], unit=d['u']) for d in lessons_p1]
    entries += [dict(slug=d['slug'], title=d['title'], grade=GRADE_NUM[d['grade']], grade_ar=d['grade'],
                     grade_en=GRADE_EN[GRADE_NUM[d['grade']]], unit=d['unit']) for d in
                sorted(lessons, key=lambda d: (GRADE_NUM[d['grade']], d['term'], d['unit'], d['lesson'], d['slug']))]
    out.mkdir(parents=True, exist_ok=True)
    entries += review_entries()
    # A term the reader can name («الترم الثاني») has to be filterable, and the slug
    # already carries it: p2-t1-… is term 1, review-t1-… is term 1.
    for entry in entries:
        m = re.search(r'-t(\d)-', entry['slug'])
        entry['term'] = int(m.group(1)) if m else 0
    (out / 'search-index.json').write_text(json.dumps(entries, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    (out / 'index.html').write_text(hub('مقالات شرح الإنجليزي من جيسيكا', links,
      'مقالات بسيطة بتشرح كل درس إنجليزي من كتاب الوزارة، مع فيديو وأسئلة تجرّب بيها نفسك.',
      BASE + '/articles/', '../', search=True,
      extra='<p class="watch-link"><a href="../watch/">🎬 كل دروس الفيديو</a> · '
            '<a class="share" href="https://wa.me/?text=' + quote('كل مقالات شرح الإنجليزي من جيسيكا ' + BASE + '/articles/', safe='') + '" target="_blank" rel="noopener">شارك على واتساب</a></p>'
            '<p class="learn-link"><a href="../learn/">شوف الشروحات مرتّبة بالصف والترم</a></p>'
            '<p class="yt-links"><a href="https://www.youtube.com/@JessicaEduEG" target="_blank" rel="noopener">قناة جيسيكا على يوتيوب</a>'
            ' · <a href="https://www.youtube.com/@JessicaEduEG/playlists" target="_blank" rel="noopener">كل قوائم التشغيل بالترتيب</a></p>'
            '<p class="review-links">مراجعة الترم الأول: '
            '<a href="review-t1-primary-1/">أولى ابتدائي</a> · '
            '<a href="review-t1-prep-1/">أولى إعدادي</a> · '
            '<a href="review-t1-prep-2/">تانية إعدادي</a> · '
            '<a href="review-t1-prep-3/">تالتة إعدادي</a></p>', top=latest_block(lessons, dates=dates) + grade_latest_block(lessons, dates=dates), row_css=True), encoding='utf-8')

# A hub row is (href, text), or (href, text, watch_slug) when that lesson has a
# video page. The third element adds the same small «فيديو» link the review pages
# carry, so a parent browsing the grade's written lessons can jump straight to the
# lesson's video instead of opening the article first.
# Five Prep 3 lessons play a different video on their article than on their
# lesson page (same lesson, different upload, and in one case a different
# chapter), so production has to name the approved cut before either surface
# moves. Until then their hub rows get no video button: the button would send a
# reader to a video the article beside it does not play.
HUB_VID_EXCLUDE = {
    'p3-t1-u1-l3', 'p3-t1-u1-l4', 'p3-t1-u2-l2', 'p3-t1-u2-l3', 'p3-t1-u2-l4',
}

HUB_NOTE_CSS = ('li.hub-row{display:flex;flex-wrap:wrap;align-items:baseline;gap:8px}'
  # One shape for every row, so a long title and a short one do not produce two
  # different layouts on the same page (main, 2026-01-02): the title takes its own
  # line, the date and the video button share the next, the summary sits under both.
  'li.hub-row>a:first-child{flex:1 1 100%}'
  'li.hub-row>.pubdate{order:2}'
  'li.hub-row>a.vid{order:3}'
  'li.hub-row>.row-note{flex:1 0 100%;order:4;color:#4b5563;font-size:15px;line-height:1.9;margin:4px 0 0}'
  # The note row must not flatten the video button: `display:block` on the row turned
  # a.vid back into an inline box and its min-height:44px stopped applying, so the
  # button measured 18px high on a phone (Yasser, #510). Keeping the row a flex
  # container and pinning the button keeps the 44px target #506 shipped.
  'li.hub-row>a.vid{display:inline-flex;align-items:center;justify-content:center}'
  'li.hub-unit{list-style:none;margin:18px 0 0;padding:0;font-size:17px;color:#0b5f56}')

HUB_VID_CSS = ('li.hub-row{display:flex;align-items:baseline;gap:8px}'
  'li.hub-row>a:first-child{flex:1 1 auto;min-width:0}'
  'li.hub-row>a.vid{flex:0 0 auto;min-height:44px;line-height:44px;padding:0 10px;border-radius:8px;'
  'background:#e6f7f3;color:#0a5b50;font-size:15px;text-decoration:none}'
  # A phone has no room for a long lesson title beside a date and a video button: the
  # title takes its own line and the date sits with the button under it.
  '@media(max-width:430px){li.hub-row{flex-wrap:wrap}li.hub-row>a:first-child{flex:1 1 100%}li.hub-row>.pubdate{order:2}'
  'li.hub-row>a.vid{order:3}}')


def english_playlist(grade):
    """The grade's English Term 1 playlist, read from the one place it is verified.

    scripts/watch-playlists.mjs owns the map (each id checked on the channel's own
    playlist page), so the hub asks it instead of keeping a second copy.
    """
    try:
        raw = subprocess.run(
            ['node', '-e', 'import("./scripts/watch-playlists.mjs").then(m=>console.log(JSON.stringify('
             'm.playlistLink({id:"p%d-t1-u1-l1",subject:"english",grade:%d}))))' % (grade, grade)],
            capture_output=True, text=True, timeout=60, check=True).stdout.strip()
        hit = json.loads(raw) if raw else None
        return hit['url'] if hit else None
    except Exception:
        return None


def hub_jsonld(canon, title, items):
    """The structured data a hub page never had (idea 254): where the page sits, and
    the lessons it lists, in the order it lists them.

    A BreadcrumbList mirrors the trail the page already shows (الرئيسية ← المقالات ←
    الصف), and an ItemList carries the same lesson links in the same order. Both are
    additive: nothing on the page changes, and the fingerprints in
    scripts/head-links.mjs strip them so the sitemap does not move.
    """
    home, arts = BASE + '/', BASE + '/articles/'
    trail = [{"@type": "ListItem", "position": 1, "name": "الرئيسية", "item": home},
             {"@type": "ListItem", "position": 2, "name": "المقالات", "item": arts}]
    if canon.rstrip('/') != arts.rstrip('/'):
        trail.append({"@type": "ListItem", "position": 3, "name": title, "item": canon})
    crumb = {"@context": "https://schema.org", "@type": "BreadcrumbList", "itemListElement": trail}
    elems, seen = [], set()
    for it in items:
        href = it[0] if isinstance(it, (list, tuple)) else it
        if str(href).startswith('#'):
            continue
        u = urljoin(canon, str(href))
        if u in seen:
            continue
        seen.add(u)
        elems.append({"@type": "ListItem", "position": len(elems) + 1, "url": u})
    lst = {"@context": "https://schema.org", "@type": "ItemList",
           "numberOfItems": len(elems), "itemListElement": elems}
    return ('<script type="application/ld+json" data-hub="breadcrumb">%s</script>'
            '<script type="application/ld+json" data-hub="items">%s</script>'
            % (json.dumps(crumb, ensure_ascii=False), json.dumps(lst, ensure_ascii=False)))


def hub(title, items, desc, canon, crumb_up, search=False, watch_grade=None, extra='', top='', quiz_grade=None, quiz_grade_ar='', learn_grade=None, dates=None, row_css=False, blog_grade=None, review_grade=None, row_notes=None):
    rows = []
    has_vid = False
    has_note = False
    has_date = False
    for item in items:
        h, t = item[0], item[1]
        if str(h).startswith('#'):
            rows.append('<li class="hub-unit"><b>%s</b></li>' % bdi(t))
            continue
        vid = item[2] if len(item) > 2 and item[2] else None
        slug = h.rstrip('/').rsplit('/', 1)[-1]
        when = (dates or {}).get(slug)
        date = stamp(when) if when else ''
        has_date = has_date or bool(date)
        # One line of the lesson's own summary under its title: a grade hub that only
        # lists titles reads as a thin page (grade-4 carried 246 words). The line is the
        # lesson's first summary sentence, so the hub cannot say anything the article
        # does not already say.
        note_html = ''
        note = (row_notes or {}).get(slug)
        if note:
            has_note = True
            note_html = '<div class="row-note">%s</div>' % e(note)
        if vid:
            has_vid = True
            rows.append('<li class="hub-row"><a href="%s">%s</a>%s%s'
                        '<a class="vid" href="../../watch/%s/">فيديو</a></li>' % (h, bdi(t), date, note_html, e(vid)))
        else:
            # Same row class either way: a plain <li> fell back to the list's own
            # layout and the date sat glued to the title (grade-9, #448).
            rows.append('<li class="hub-row"><a href="%s">%s</a>%s%s</li>' % (h, bdi(t), date, note_html))
    lis = ''.join(rows)
    watch = ('<p><a href="../../watch/#grade-%d">فيديوهات الصف</a></p>' % watch_grade) if watch_grade else ''
    pl = english_playlist(watch_grade) if watch_grade else None
    if pl:
        watch += ('<p><a href="%s" target="_blank" rel="noopener">شوف فيديوهات إنجليزي الصف بالترتيب على يوتيوب</a>'
                  ' · <a href="https://www.youtube.com/@JessicaEduEG" target="_blank" rel="noopener">قناة جيسيكا على يوتيوب</a></p>' % pl)
    if watch_grade:
        share = 'https://wa.me/?text=' + quote(title + ' ' + canon, safe='')
        share_fb = 'https://www.facebook.com/sharer/sharer.php?u=' + quote(canon, safe='')
        watch += ('<p><a href="%s" target="_blank" rel="noopener">شارك على واتساب</a> · '
                  '<a href="%s" target="_blank" rel="noopener">شارك على فيسبوك</a> · '
                  '<a href="../../welcome/grades/">كتب الصف</a></p>' % (share, share_fb))
    page = ('<!doctype html>\n<html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">\n<meta name="robots" content="index,follow,max-image-preview:large">\n'
      '<title>%s</title>\n<meta name="description" content="%s">\n<link rel="canonical" href="%s">\n<link rel="alternate" type="application/rss+xml" title="Jessica — أحدث الدروس والمقالات" href="https://bishoynabilanis.github.io/jessica/welcome/feed.xml">\n'
      '<meta property="og:type" content="website"><meta property="og:title" content="%s"><meta property="og:description" content="%s"><meta property="og:url" content="%s">\n<meta property="og:image" content="%s/og.jpg"><meta name="twitter:card" content="summary_large_image">\n<style>%s</style></head><body><main>\n'
      '<h1>%s</h1><p>%s</p>%s<ul class="hub-links">%s</ul>%s%s%s%s%s%s%s<p><a href="%s">رجوع</a></p></main></body></html>\n') % (e(title), e(desc), canon, e(title), e(desc), canon, BASE, CSS + (SEARCH_CSS if search else '') + (HUB_VID_CSS if (has_vid or has_date or row_css) else '') + (HUB_NOTE_CSS if has_note else ''), e(title), e(desc), top, lis, SEARCH_FORM if search else '', watch, extra, quiz_link(quiz_grade, quiz_grade_ar) if quiz_grade else '', blog_grade_link(blog_grade, quiz_grade_ar) if blog_grade else '', learn_link(learn_grade) if learn_grade else '', term_review_link(review_grade, quiz_grade_ar) if review_grade else '', crumb_up)
    return page.replace('</head>', hub_jsonld(canon, title, items) + '</head>', 1)

def row_note(d):
    """One line under a hub row: the lesson's own first summary sentence.

    The hub already listed the lesson title; a title alone is not a reason for a page
    to rank, and the grade hubs that carry few articles (Grade 4: five, Grade 5: five)
    read as thin. The text comes from the article's own summary list, so the hub never
    says anything the article does not say.
    """
    try:
        raw = d['summary'][0]
    except (KeyError, IndexError, TypeError):
        return ''
    txt = re.sub(r'\s+', ' ', re.sub(r'<[^>]+>', '', raw)).strip()
    if len(txt) > 150:
        txt = txt[:150].rsplit(' ', 1)[0] + '…'
    return txt


def main():
    default_data = Path(__file__).resolve().parent / 'data'
    public = default_data.parents[2] / 'public' / 'articles'
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--data', type=Path, default=default_data)
    parser.add_argument('--out', type=Path, default=public)
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument('--hubs-only', action='store_true')
    mode.add_argument('--index-only', action='store_true')
    args = parser.parse_args()
    dd, out = args.data.resolve(), args.out.resolve()
    complete = dd == default_data
    if not complete and (out == public or public in out.parents):
        parser.error('custom data requires an --out outside public/articles')
    lessons = []
    for fn in sorted(glob.glob(os.path.join(dd, '*.json'))):
        d = json.load(open(fn, encoding='utf-8')); validate(d, fn); d['_file'] = fn; lessons.append(d)
    titles = {d['slug']: d['title'] for d in lessons}
    for d in lessons:
        for k in ('prev', 'next'):
            if d[k] and d[k] not in titles: raise SystemExit('%s: %s points to unknown lesson %r' % (d['slug'], k, d[k]))
    if not (args.hubs_only or args.index_only):
        for d in lessons:
            os.makedirs(os.path.join(out, d['slug']), exist_ok=True)
            open(os.path.join(out, d['slug'], 'index.html'), 'w', encoding='utf-8').write(lang_en(page(d, titles)))
    if not lessons: return
    # The hubs stamp each lesson link with the date that lesson's own page declares.
    dates = published_dates(out)
    notes = {d['slug']: row_note(d) for d in lessons}
    grades = sorted({(GRADE_NUM[d['grade']], d['grade']) for d in lessons})
    links = [('grade-%d/' % g, 'دروس ' + gar) for g, gar in grades]
    lessons_p1 = sorted(build_p1.L, key=lambda d: (d['u'], d['n'])) if complete else []
    if complete:
        links.insert(0, (build_p1.HUB + '/', 'دروس ' + build_p1.G))
    if not args.index_only:
        for g, gar in grades:
            path = out / ('grade-%d' % g) / 'index.html'
            path.parent.mkdir(parents=True, exist_ok=True)
            its = []
            cur_unit = None
            for d in sorted(lessons, key=lambda x: (x['unit'], x['lesson'])):
                if GRADE_NUM[d['grade']] != g:
                    continue
                # The book is organised by unit; the hub listed every lesson in one flat
                # list. A unit heading costs nothing and shows the reader where the lesson
                # sits in the book.
                if d['unit'] != cur_unit:
                    cur_unit = d['unit']
                    ut = d.get('unit_title_en') or ''
                    its.append(('#unit-%d' % d['unit'],
                                'الوحدة %s%s' % (str(d['unit']).translate(AR_DIGITS), (': ' + ut) if ut else ''),
                                None))
                its.append(('../%s/' % d['slug'], d['title'],
                            None if d['slug'] in HUB_VID_EXCLUDE else watch_id(g, d['unit'], d['lesson'])))
            path.write_text(hub('شرح إنجليزي %s: كل الدروس' % gar, its,
              'كل مقالات شرح الإنجليزي لـ%s في مكان واحد، كل مقال مربوط بفيديو الدرس وأسئلة تجرّب بيها نفسك.' % gar,
              url('grade-%d' % g), '../', watch_grade=g, quiz_grade=g, quiz_grade_ar=gar, learn_grade=g, blog_grade=g, review_grade=g,
              dates=dates, row_notes=notes), encoding='utf-8')
        if complete:
            slug, grade = build_p1.HUB, build_p1.G
            items = [(f"../{d['slug']}/", f"الوحدة {d['u']}، الدرس {d['n']}: {d['ta']}",
                      watch_id(1, d['u'], d['n'])) for d in lessons_p1]
            path = out / slug / 'index.html'
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_text(hub(f'شرح إنجليزي {grade}: كل الدروس', items,
              'كل مقالات شرح إنجليزي الصف الأول الابتدائي للترم الأول من جيسيكا، مرتبة حسب الوحدة والدرس.', url(slug), '../', watch_grade=1, quiz_grade=1, quiz_grade_ar='أولى ابتدائي', learn_grade=1, blog_grade=1, review_grade=1,
              dates=dates), encoding='utf-8')
    article_index(out, lessons, lessons_p1, links, dates=dates)
if __name__ == '__main__': main()
