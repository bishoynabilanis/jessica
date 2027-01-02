#!/usr/bin/env python3
"""Generate the seasonal 'مراجعة الترم الأول' landing pages, one links-only hub
per grade from scripts/articles/review_t1.json, grouped by unit, with the
official exam-dates line on top. Every link text must equal the lesson's
published title (the lesson data JSON, or build_p1.L for Primary 1): a drift
fails the build instead of shipping a wrong label.
Usage: build_review.py [--data FILE] [--out DIR]
A custom --data requires an --out outside public/articles."""
import argparse, glob, json, os, re, subprocess, sys
from pathlib import Path
from urllib.parse import quote, urljoin

sys.path.insert(0, str(Path(__file__).resolve().parent))
from build_articles import CSS, BASE, GRADE_NUM, arabic_date, e, jld
import build_p1

SAFE = re.compile(r'^[A-Za-z0-9_-]+$')
REQ = ['slug', 'title', 'h1', 'meta_description', 'exam_line', 'grade_hub', 'grade_hub_label', 'units', 'watch_hub', 'watch_hub_label', 'subject_hub', 'subject_hub_label']
REVIEW_GRADE = {'review-t1-primary-1': 1, 'review-t1-prep-1': 7, 'review-t1-prep-2': 8, 'review-t1-prep-3': 9}

def _playlists():
    """Grade -> Term-1 English playlist, read from the watch pages' own map so a review
    page can never name a different playlist than the grade's lesson pages (idea 339)."""
    f = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'watch-playlists.mjs')
    try:
        src = open(f, encoding='utf-8').read()
    except OSError:
        print('warning: watch-playlists.mjs not found; review pages get no playlist line', file=sys.stderr)
        return {}
    m = re.search(r'ENGLISH_PLAYLISTS_T1\s*=\s*\{(.*?)\}', src, re.S)
    return {int(g): pid for g, pid in re.findall(r"(\d+):\s*'([A-Za-z0-9_-]+)'", m.group(1))} if m else {}


PLAYLISTS_T1 = _playlists()
# Grades whose watch rows are the book's own lessons, checked title by title.
# Prep 1 used to be left out: its watch rows were grammar videos (الأجهزة الرقمية,
# المضارع البسيط, ظروف التكرار) while the book's Unit 1 runs A Day in my Digital
# Life, How We Use Technology, Digital Devices - the same drift Prep 2 had before
# its remap. That remap has since landed: on 2027-01-01 every one of the grade's 40
# English videos carries the same slug, unit and lesson as its book article (the
# 41st is a science video and never reaches this page), so the chip is safe to show.
VIDEO_GRADES = {1, 7, 8, 9}
ARTICLE_GRADE = {'خامسة ابتدائي': 5, 'أولى إعدادي': 7, 'تانية إعدادي': 8, 'تالتة إعدادي': 9}

REVIEW_PUBLISHED = '2026-12-11'  # the day these four pages first went live (git)


def lesson_date(slug):
    """The day the lesson page itself states, as YYYY-MM-DD, or None.

    Read back from the built page, the same way trendradar's page_date does: the lesson
    data carries a source label, not a date, and the page is the thing a crawler reads.
    build_articles.py runs before this script, so the pages exist by now."""
    f = Path(__file__).resolve().parents[2] / 'public' / 'articles' / slug / 'index.html'
    try:
        body = f.read_text(encoding='utf-8')
    except OSError:
        return None
    m = re.search(r'"datePublished":\s*"(\d{4}-\d{2}-\d{2})', body)
    return m.group(1) if m else None


def newest_lesson_date(p):
    """The day this review last changed: the newest lesson it collects, never before it
    was published.

    A review page is only as fresh as the newest lesson it points at, so that is what
    its visible 'last updated' line and its dateModified say (idea 270). The lessons can
    be older than the page itself - their dates are the days their own pages went up -
    and a page cannot claim it was modified before it existed, so the page's first day
    is the floor."""
    dates = [lesson_date(l['slug']) for u in p['units'] for l in u['lessons']]
    dates = [d for d in dates if d] + [REVIEW_PUBLISHED]
    return max(dates)


def watch_pages():
    """(grade, unit, lesson) -> (watch slug, playable) from the watch data.

    Resolved on numbers, never by copying the article slug: p2-* is Prep 2 in
    /articles/ and Primary 2 in /watch/.
    """
    out = {}
    ambiguous = set()
    try:
        raw = subprocess.run(
            ['node', '-e', 'import("./scripts/watch-videos-data.mjs").then(m=>console.log(JSON.stringify('
             'm.VIDEOS.map(v=>[v.id,v.grade,v.unit,v.lesson,!v.unavailable,v.extra===true,v.subject]))))'],
            capture_output=True, text=True, check=True).stdout
        for wid, grade, unit, lesson, playable, extra, subject in json.loads(raw):
            # English only: a science or maths row at the same grade/unit/lesson
            # is a different lesson, and the review pages are English revision.
            if extra or subject != 'english':
                continue
            key = (int(grade), int(unit), int(lesson))
            if key in out:
                # Two English rows claiming one lesson: ambiguous, so no link.
                out.pop(key, None)
                ambiguous.add(key)
                continue
            if key in ambiguous:
                continue
            out[key] = (wid, bool(playable))
    except Exception:
        return {}
    return out

WATCH = watch_pages()

def lesson_video(slug, page_grade):
    """(watch slug, playable) for a lesson article, or None."""
    data = Path(__file__).resolve().parent / 'data' / ('%s.json' % slug)
    if data.exists():
        try:
            d = json.loads(data.read_text(encoding='utf-8'))
            grade = ARTICLE_GRADE.get(d.get('grade'))
            if grade and d.get('unit') and d.get('lesson'):
                return WATCH.get((grade, int(d['unit']), int(d['lesson'])))
        except Exception:
            return None
        return None
    # Primary 1 keeps no data file; there the lesson and its watch page share a
    # slug, and the grade has to agree with the page the link sits on.
    for (grade, _u, _l), (wid, playable) in WATCH.items():
        if wid == slug and grade == page_grade:
            return (wid, playable)
    return None
EXTRA_CSS = ('.exam{background:#ffe3a3;border-radius:10px;padding:10px 14px;font-weight:600}'
 'main>ul a,main>section a{display:inline-block;min-height:44px;line-height:44px}'
 # The video chip belongs to the lesson it sits on: one flex line, the title
 # takes the width and wraps inside it, the chip never drifts to a line of its own.
 'li.rev-row{display:flex;align-items:baseline;gap:8px}'
 'li.rev-row>a:first-child{flex:1 1 auto;min-width:0}'
 'li.rev-row>a.vid{flex:0 0 auto;min-height:44px;line-height:44px;padding:0 10px;border-radius:8px;background:#e6f7f3;color:#0a5b50;font-size:15px;text-decoration:none}'
 # Share links a reader chooses to use: no script, no third-party widget, just
 # the two official share URLs on this page's own canonical address.
 'p.share{margin:6px 0 0;font-size:15px}'
 'p.share a{display:inline-block;min-height:44px;line-height:44px;padding:0 8px}'
 # A review page is what a parent prints before an exam, so it carries the same
 # print control the lesson articles already use (its .printbtn rule comes from
 # the shared CSS imported from build_articles), and the button itself never
 # reaches the paper.
 'p.printrow{margin:6px 0 0}'
 # Printed review pages are a links sheet: the share row and the print button are
 # screen affordances, so they leave the paper exactly like the CTA line does.
 '@media print{p.share,.printrow{display:none}}')

def published_titles(data_dir):
    """Lesson title as published on the lesson page: data JSON for prep grades, build_p1.L for Primary 1."""
    t = {}
    for fn in glob.glob(os.path.join(data_dir, '*.json')):
        d = json.load(open(fn, encoding='utf-8'))
        t[d['slug']] = d['title']
    for d in build_p1.L:
        t[d['slug']] = 'الوحدة %s، الدرس %s: %s' % (d['u'], d['n'], d['ta'])
    return t

def validate(p, titles, where):
    miss = [k for k in REQ if k not in p]
    if miss: raise SystemExit('%s: missing %s' % (where, miss))
    if not SAFE.match(p['slug']): raise SystemExit('%s: unsafe slug' % where)
    if not p['units']: raise SystemExit('%s: no units' % where)
    seen = set()
    for u in p['units']:
        if not u.get('label') or not u.get('lessons'): raise SystemExit('%s: unit needs label and lessons' % where)
        for l in u['lessons']:
            s = l.get('slug', '')
            if not SAFE.match(s): raise SystemExit('%s: unsafe lesson slug %r' % (where, s))
            if s not in titles: raise SystemExit('%s: unknown lesson %r' % (where, s))
            if s in seen: raise SystemExit('%s: duplicate lesson %r' % (where, s))
            seen.add(s)
            if l.get('text') != titles[s]:
                raise SystemExit('%s: link text for %r does not equal the published title' % (where, s))
    # The subject-landing link is a site page, not an article: resolve it from this
    # page's own directory and fail the build if the page is not there, so a review
    # page can never ship a link to a subject landing that does not exist.
    target = (Path('public') / 'articles' / p['slug'] / p['subject_hub']).resolve()
    if not (target / 'index.html').is_file():
        raise SystemExit('%s: subject_hub %r is not a generated page' % (where, p['subject_hub']))

# The review lessons (Review 1, Review 2 …) are lessons of the same term and they have
# article pages, but the review page only listed the six units' lessons, so a reader
# revising from it never reached them. The list is derived from the lesson data, not
# typed per page: a grade gets the unit exactly when it has review-lesson articles,
# and a new one appears here the day its page is built (idea 323).
REVIEW_LESSON = re.compile(r'-r\d+-l\d+$')


def review_lessons(page_grade, data_dir):
    """The grade's review-lesson articles, in book order, as (slug, title)."""
    if not page_grade:
        return []
    found = []
    for fn in glob.glob(os.path.join(data_dir, '*.json')):
        d = json.load(open(fn, encoding='utf-8'))
        slug = d.get('slug') or ''
        if not REVIEW_LESSON.search(slug) or GRADE_NUM.get(d.get('grade')) != page_grade:
            continue
        if not (Path('public') / 'articles' / slug / 'index.html').is_file():
            continue
        found.append((int(d.get('unit') or 0), int(d.get('lesson') or 0), slug, d['title']))
    return [(slug, title) for _u, _l, slug, title in sorted(found)]


def page(p):
    slug = p['slug']
    canon = '%s/articles/%s/' % (BASE, slug)
    # User-initiated shares only: the page's own canonical address, nothing else.
    share_wa = 'https://wa.me/?text=' + quote(p['title'] + ' ' + canon, safe='')
    share_fb = 'https://www.facebook.com/sharer/sharer.php?u=' + quote(canon, safe='')
    upd = newest_lesson_date(p)
    collection = {"@context": "https://schema.org", "@type": "CollectionPage", "name": p['title'],
      "description": p['meta_description'], "url": canon, "inLanguage": "ar", "isAccessibleForFree": True,
      "publisher": {"@type": "Organization", "name": "Jessica جيسيكا", "url": BASE + "/"},
      "datePublished": REVIEW_PUBLISHED, "dateModified": upd}
    crumbs = {"@context": "https://schema.org", "@type": "BreadcrumbList", "itemListElement": [
      {"@type": "ListItem", "position": 1, "name": "Jessica جيسيكا", "item": BASE + "/"},
      {"@type": "ListItem", "position": 2, "name": "كل المقالات", "item": BASE + "/articles/"},
      {"@type": "ListItem", "position": 3, "name": p['title'], "item": canon}]}
    page_grade = REVIEW_GRADE.get(slug)
    # The page renders every lesson it links, in book order; the same list feeds the
    # ItemList below, so the structured data can never name a lesson the page does not
    # show or miss one it does (idea 326).
    ordered = []
    def lesson_li(l):
        vid = lesson_video(l['slug'], page_grade) if page_grade in VIDEO_GRADES else None
        # Only a lesson whose page actually plays gets the link: sending a
        # reader to a placeholder would promise a video that is not there.
        extra = ''
        if vid and vid[1]:
            extra = ' <a class="vid" href="../../watch/%s/">فيديو</a>' % vid[0]
        ordered.append((l['slug'], l['text']))
        return '<li class="rev-row"><a href="../%s/">%s</a>%s</li>' % (l['slug'], e(l['text']), extra)
    units = '\n'.join('<h2>%s</h2>\n<ul>%s</ul>' % (e(u['label']), ''.join(
        lesson_li(l) for l in u['lessons'])) for u in p['units'])
    # A page may already list its review lessons inside its units (prep-1 and prep-3
    # do, under «المراجعة 1» and «المراجعة 2»). Only the ones missing from the page are
    # appended, so no lesson is linked twice (Ibrahim on #495).
    listed = {l['slug'] for u in p['units'] for l in u['lessons']}
    extra_lessons = [x for x in review_lessons(page_grade, os.path.join('scripts', 'articles', 'data'))
                     if x[0] not in listed]
    if extra_lessons:
        units += '\n<h2>%s</h2>\n<ul>%s</ul>' % (e('المراجعة'), ''.join(
            lesson_li({'slug': slug, 'text': title}) for slug, title in extra_lessons))
    # A CollectionPage says "this is a set" and nothing about the set; the ItemList
    # names its lessons and their order. No Course type is claimed and no rich result is
    # promised: Google's carousel needs ItemList plus Course/Movie/Recipe/Restaurant, and
    # none of those describes a revision page (idea 326).
    # The review page links its lessons one by one; the grade's ordered playlist was the
    # one route it never offered (idea 339). Wording matches the grade pages.
    _pl = PLAYLISTS_T1.get(page_grade)
    playlist_html = ('<p class="grade-playlist"><a href="https://www.youtube.com/playlist?list=%s">'
                     'شوف فيديوهات إنجليزي الصف بالترتيب على يوتيوب</a></p>\n' % _pl) if _pl else ''
    item_list = {"@context": "https://schema.org", "@type": "ItemList",
      "name": p['title'], "url": canon, "numberOfItems": len(ordered),
      "itemListOrder": "https://schema.org/ItemListOrderAscending",
      "itemListElement": [{"@type": "ListItem", "position": i, "name": text,
        "url": urljoin(canon, '../%s/' % slug_)} for i, (slug_, text) in enumerate(ordered, 1)]}
    return ('<!doctype html>\n<html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">\n<meta name="robots" content="index,follow,max-image-preview:large">\n'
      '<title>%s</title>\n<meta name="description" content="%s">\n<link rel="canonical" href="%s">\n'
      '<link rel="icon" href="../../icons/icon.svg" type="image/svg+xml">\n<link rel="apple-touch-icon" href="../../icons/icon-192.png">\n<meta name="theme-color" content="#05070f">\n'
      '<meta property="og:title" content="%s"><meta property="og:description" content="%s"><meta property="og:url" content="%s"><meta property="og:type" content="website">\n'
      '<meta property="og:image" content="%s/og.jpg"><meta name="twitter:card" content="summary_large_image">\n<style>%s</style>\n%s\n%s\n%s\n</head><body><a class="skip" href="#main">تخطَّ إلى الدروس</a><main id="main">\n'
      '<nav aria-label="breadcrumb"><a href="../../">Jessica جيسيكا</a> › <a href="../">كل المقالات</a></nav>\n'
      '<h1>%s</h1>\n<p class="exam">%s</p>\n<p class="pubdate">آخر تحديث: <time datetime="%s">%s</time></p>\n'
      '<p class="printrow"><button type="button" class="printbtn">اطبع المراجعة</button></p>\n%s\n%s'
      '<p class="cta"><a href="%s">%s</a> · <a href="%s">%s</a> · <a href="%s">%s</a> · <a href="../">كل المقالات</a></p>\n'
      '<p class="printrow"><button type="button" class="printbtn">اطبع المراجعة</button></p>\n'
      '<p class="share"><a href="%s" target="_blank" rel="noopener">شارك على واتساب</a> · <a href="%s" target="_blank" rel="noopener">شارك على فيسبوك</a></p>\n'
      '<script>(function(){document.querySelectorAll(".printbtn").forEach(function(b){b.addEventListener("click",function(){window.print();});});})();</script>\n</main></body></html>\n') % (
      e(p['title']), e(p['meta_description']), canon, e(p['title']), e(p['meta_description']), canon, BASE,
      CSS + EXTRA_CSS, jld(collection), jld(crumbs), jld(item_list), e(p['h1']), e(p['exam_line']), upd, arabic_date(upd), units, playlist_html, e(p['grade_hub']), e(p['grade_hub_label']), e(p['watch_hub']), e(p['watch_hub_label']), e(p['subject_hub']), e(p['subject_hub_label']),
      share_wa, share_fb)

def main():
    default_data = Path(__file__).resolve().parent / 'review_t1.json'
    public = default_data.parents[2] / 'public' / 'articles'
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--data', type=Path, default=default_data)
    parser.add_argument('--out', type=Path, default=public)
    args = parser.parse_args()
    dd, out = args.data.resolve(), args.out.resolve()
    if dd != default_data and (out == public or public in out.parents):
        parser.error('custom data requires an --out outside public/articles')
    titles = published_titles(str(default_data.parent / 'data'))
    doc = json.load(open(dd, encoding='utf-8'))
    for p in doc['pages']:
        validate(p, titles, dd.name + ':' + p.get('slug', '?'))
        d = out / p['slug']
        d.mkdir(parents=True, exist_ok=True)
        (d / 'index.html').write_text(page(p), encoding='utf-8')
        print('%s: %d lessons' % (p['slug'], sum(len(u['lessons']) for u in p['units'])))

if __name__ == '__main__': main()
