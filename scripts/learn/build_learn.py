#!/usr/bin/env python3
"""Landing pages /learn/<slug>/ + /learn/ index. Reads article data JSON (same files build_articles.py uses).
Usage: build_learn.py --data DIR [--data DIR2 ...] --out public/learn --lastmod YYYY-MM-DD [--sitemap-out FILE]"""
import sys, os, re, json, glob, html as H
from urllib.parse import quote
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from build_articles import BASE, CSS, jld, e, lang_en
# one page per (grade, subject, term) that has real articles. prefix = article slug prefix.
PAGES = [
 dict(slug='prim5-english-t1', prefix='p5-t1-', grade='خامسة ابتدائي', gnum=5, subject='إنجليزي', term='ترم 1', termlong='الترم الأول', gradelong='الصف الخامس الابتدائي'),
 dict(slug='prep1-english-t1', prefix='pr1-t1-', grade='أولى إعدادي', gnum=7, subject='إنجليزي', term='ترم 1', termlong='الترم الأول', gradelong='الصف الأول الإعدادي', hold=True),
 dict(slug='prep2-english-t1', prefix='p2-t1-', grade='تانية إعدادي', gnum=8, subject='إنجليزي', term='ترم 1', termlong='الترم الأول', gradelong='الصف الثاني الإعدادي', hold=True),
 dict(slug='prep3-english-t1', prefix='p3-t1-', grade='تالتة إعدادي', gnum=9, subject='إنجليزي', term='ترم 1', termlong='الترم الأول', gradelong='الصف الثالث الإعدادي', newcur=True),
]
APP = BASE + '/'; CHANNEL = 'https://youtube.com/@JessicaEduEG'
# Videos with no article are part of the guide: the prep3 assessment corners are
# video-only, so a rebuild without them silently drops a row and changes the
# lesson count (39 -> 38). Default to the committed file so the count is the same
# on every rebuild.
_DEFAULT_VIDEOS = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'learn_videos.json')
DEFAULT_VIDEOS = _DEFAULT_VIDEOS if os.path.exists(_DEFAULT_VIDEOS) else None
# Grade hubs on /articles/ that have written explanations but no ordered collection
# on /learn/ yet. Without these the page promises «شروحات لكل صف وترم» and then
# shows two grades out of six.
MORE_GRADES = [
 ('primary-1', 'الصف الأول الابتدائي'),
 ('grade-4', 'رابعة ابتدائي'),
 ('grade-7', 'أولى إعدادي'),
 ('grade-8', 'تانية إعدادي'),
]
# Grade quizzes that already exist on the site; a grade missing here names none.
QUIZ = {5: 'primary-5', 9: 'prep-3'}
def _watch_ids():
    f = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'watch-videos-data.mjs')
    try: return set(re.findall(r'id: "([^"]+)"', open(f, encoding='utf-8').read()))
    except OSError:
        print('warning: watch-videos-data.mjs not found; /learn/ video links fall back to YouTube', file=sys.stderr)
        return set()
WATCH_IDS = _watch_ids()

def _playlists():
    """Grade -> Term-1 English playlist, read from the watch pages' own map so the
    hub and the lesson pages can never name different playlists for one grade."""
    f = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'watch-playlists.mjs')
    try: src = open(f, encoding='utf-8').read()
    except OSError:
        print('warning: watch-playlists.mjs not found; grade hubs get no playlist line', file=sys.stderr)
        return {}
    m = re.search(r'ENGLISH_PLAYLISTS_T1\s*=\s*\{(.*?)\}', src, re.S)
    return {int(g): pid for g, pid in re.findall(r"(\d+):\s*'([A-Za-z0-9_-]+)'", m.group(1))} if m else {}


PLAYLISTS_T1 = _playlists()
def video_link(d):
    # A row that came from the site's own watch data names its lesson page in `watch`;
    # an article row names it in `slug`. Either way, a lesson page that exists is the
    # link the reader gets: the table already promises «بيوديك لصفحة الدرس على الموقع»
    # (idea 349). YouTube is the fallback only for a lesson with no page here.
    watch = d.get('watch') or (d['slug'] if d.get('slug') in WATCH_IDS else None)
    if watch and watch in WATCH_IDS:
        return '<a href="../../watch/%s/">شرح %s على الموقع</a>' % (watch, e(rowname(d)))
    return '<a href="https://www.youtube.com/watch?v=%s">شرح %s على يوتيوب</a>' % (d['video_id'], e(rowname(d)))
CTA_AI = 'الشرح والتدريب جوه التطبيق بمساعدة الذكاء الاصطناعي، والفيديوهات مأخوذة من كتاب الوزارة.'
def tags(s): return re.sub(r'\s+', ' ', re.sub(r'<[^>]+>', '', s)).strip()
def faq(p, n, units, na):
    g = p['gradelong']; t = p['termlong']
    return [
     ('هل فيديوهات %s ومقالاتها مجانية؟' % p['subject'], 'أيوه، كل الفيديوهات والمقالات هنا مجانية ومتاحة من غير حساب. والتطبيق نفسه مجاني ومفتوح المصدر.'),
     ('الشرح على أي كتاب؟', 'الشرح على كتاب الوزارة الرسمي لـ%s %s، وكل مقال بيذكر أرقام صفحات الكتاب.' % (g, t)),
     ('كام درس متاح دلوقتي؟', ('الدليل فيه %d فيديو شرح و%d مقال مكتوب، وكل مقال فيه أسئلة تجرّب بيها نفسك وإجاباتها.' % (n, na)) if na else ('الدليل فيه %d فيديو شرح، والمقالات المكتوبة بتتضاف تباعًا.' % n)),
     ('أقدر أمرّن نفسي على الدرس بعد ما أشوفه؟', 'أيوه، كل مقال فيه جزء «جرّب بنفسك» بإجاباته، وفي التطبيق فيه امتحانات تدريبية وبطاقات مراجعة بتتعمل من كتابك.'),
     ('فين بياناتي ومفتاحي في التطبيق؟', 'كل حاجة على جهازك فقط: المفتاح في المتصفح والكتب في تخزين التطبيق المحلي. مفيش سيرفر ومفيش حساب.'),
    ]
def intro(p, n, na):
    if na == n:
        mid = 'لكل درس فيديو شرح قصير ومقال مكتوب بنفس ترتيب كتاب الوزارة، مع أسئلة تجرّب بيها نفسك وإجاباتها. '
        end = 'المقال بيشرح الدرس خطوة خطوة بأسلوب بسيط، وفي آخره أسئلة بإجاباتها تتأكد بيها إنك فهمت. '
    else:
        mid = 'لكل درس فيديو شرح قصير على كتاب الوزارة، وبنضيف المقالات المكتوبة للدروس تباعًا، وفي كل مقال أسئلة تجرّب بيها نفسك وإجاباتها. '
        end = 'المقالات المتاحة دلوقتي بتشرح الدرس خطوة خطوة بأسلوب بسيط، والباقي بيتضاف أول ما يجهز. '
    return ('هنا هتلاقي دروس %s %s %s في مكان واحد: %sابدأ من الدرس اللي محتاجه أو ارجع للدروس بالترتيب، وكل صف في الجدول تحت بيوديك لصفحة الدرس على الموقع أو للفيديو على يوتيوب، وللمقال لو موجود. %sالدليل فيه حاليًا %d فيديو شرح و%d مقال مكتوب.') % (p['subject'], p['gradelong'], p['termlong'], mid, end, n, na)
def meta(p, n, na=None):
    na = n if na is None else na
    cur = 'المنهج الجديد، ' if p.get('newcur') else ''
    if na == n: tail = 'بفيديو شرح ومقال مكتوب لكل درس، على كتاب الوزارة، ومجانًا'
    elif na == 0: tail = 'بفيديو لكل درس، على كتاب الوزارة الرسمي، ومجانًا من جيسيكا'
    else: tail = 'بفيديو شرح لكل درس ومقال مكتوب لـ%d منها، على كتاب الوزارة، ومجانًا' % na
    return 'شرح %s %s %s: %s%d درس %s، مرتبة وحدة بوحدة.' % (p['subject'], p['gradelong'], p['termlong'], cur, n, tail)
LEARN_CSS = ('.term-review a,a.term-review,.grade-playlist a,a.grade-playlist,.blog-grade a{display:inline-flex;align-items:center;min-height:44px;padding:11px 8px}' 'table.learn-table{display:table;overflow:visible}' 'table.learn-table th,table.learn-table td{overflow-wrap:anywhere}' '@media (max-width:640px){' 'table.learn-table thead{display:none}' 'table.learn-table,table.learn-table tbody,table.learn-table tr,table.learn-table td{display:block;width:auto}' 'table.learn-table tr{border:1px solid #ddd;border-radius:12px;margin:0 0 10px;padding:8px 10px;background:#fff}' 'table.learn-table td{border:0;padding:3px 0}' 'table.learn-table td::before{content:attr(data-label);display:block;font-size:13px;color:#666}' '}')
def title(p): return 'شرح %s %s %s - فيديوهات مجانية | جيسيكا' % (p['subject'], p['grade'], p['term'].replace('1', 'اول'))
def head(t, d, canon, og='website'):
    return ('<!doctype html>\n<html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">\n<meta name="robots" content="index,follow,max-image-preview:large">\n'
      '<title>%s</title>\n<meta name="description" content="%s">\n<link rel="canonical" href="%s">\n<link rel="alternate" type="application/rss+xml" title="Jessica — أحدث الدروس والمقالات" href="https://bishoynabilanis.github.io/jessica/welcome/feed.xml">\n'
      '<link rel="icon" href="../../icons/icon.svg" type="image/svg+xml">\n<meta name="theme-color" content="#05070f">\n'
      '<meta property="og:type" content="%s"><meta property="og:title" content="%s"><meta property="og:description" content="%s"><meta property="og:url" content="%s">\n'
      '<meta property="og:image" content="%s/og.jpg"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta name="twitter:card" content="summary_large_image">\n<style>%s%s</style>\n') % (e(t), e(d), canon, og, e(t), e(d), canon, BASE, CSS, LEARN_CSS)
def crumbs(items): return {"@context":"https://schema.org","@type":"BreadcrumbList","itemListElement":[{"@type":"ListItem","position":i+1,"name":n,"item":u} for i,(n,u) in enumerate(items)]}
def rowname(d):
    if d.get('disp'): return d['disp']
    t = d['title'].split(' | ')[0]
    if t.startswith(('Unit', 'Review')): return t
    return 'Unit %d Lesson %d %s' % (d['unit'], d['lesson'], d['topic_en'])
# The grade's index page on the Jessica blog, when that grade has one there.
# خامسة ابتدائي (5) gained one on 2027-01-02 (blog-page_341) and the site's grade page and
# article hub already link it; /learn/ was the last surface still claiming the grade has none.
BLOG_GRADE_PAGE = {9: 'blog-page', 1: 'blog-page_793', 5: 'blog-page_341', 7: 'blog-page_30', 8: 'blog-page_142'}


def blogline(p):
    """One line to the grade's index page on the blog, on grades that have one."""
    slug = BLOG_GRADE_PAGE.get(p['gnum'])
    if not slug:
        return ''
    return ('<p class="blog-grade"><a href="https://jessica-edu-eg.blogspot.com/p/%s.html">'
            'كل دروس %s على المدونة</a></p>\n' % (slug, e(p['grade'])))


def hub_review_line(p):
    """One line to the grade's term-review page, when that page exists on disk."""
    slug = next((s for g, s, _n in REVIEW_PAGES if g == p['gnum']), None)
    if not slug:
        return ''
    here = os.path.dirname(os.path.abspath(__file__))
    if not os.path.exists(os.path.join(here, '..', '..', 'public', 'articles', slug, 'index.html')):
        return ''
    return ('<p class="term-review"><a href="../../articles/%s/">مراجعة إنجليزي الصف %s للترم الأول</a></p>\n'
            % (slug, e(p['grade'])))


def playlist_line(p):
    """One line to the grade's Term-1 playlist, with the site's own wording."""
    pid = PLAYLISTS_T1.get(p['gnum'])
    if not pid:
        return ''
    return ('<p class="grade-playlist"><a href="https://www.youtube.com/playlist?list=%s">'
            'شوف فيديوهات إنجليزي الصف بالترتيب على يوتيوب</a></p>\n' % pid)


def quizline(p):
    """One line to the grade's quick quiz, on the grades that have one."""
    q = QUIZ.get(p['gnum'])
    if not q: return ''
    return '<p class="quiz-link"><a href="../../welcome/quiz/%s/">جرّب اختبار رياضيات %s السريع في ٦٠ ثانية</a></p>\n' % (q, e(p['grade']))
def build_page(p, lessons):
    n = len(lessons); na = sum(1 for d in lessons if d.get('slug')); units = len({d['unit'] for d in lessons}); canon = '%s/learn/%s/' % (BASE, p['slug'])
    t = title(p); m = meta(p, n, na); fq = faq(p, n, units, na)
    rows = ''.join('<tr><td data-label="الدرس">%s</td><td data-label="المقال">%s</td><td data-label="الفيديو">%s</td><td data-label="ملخص">%s</td></tr>' % (
        e(rowname(d)), ('<a href="../../articles/%s/">مقال %s</a>' % (d['slug'], e(rowname(d)))) if d.get('slug') else '', video_link(d), e(tags(d['summary'][0])) if d.get('summary') else '') for d in lessons)
    if na == 0:
        rows = ''.join('<tr><td data-label="الدرس">%s</td><td data-label="الفيديو">%s</td></tr>' % (e(rowname(d)), video_link(d)) for d in lessons)
        table = '<table class="learn-table"><thead><tr><th>الدرس</th><th>الفيديو</th></tr></thead><tbody>%s</tbody></table>' % rows
    else: table = '<table class="learn-table"><thead><tr><th>الدرس</th><th>المقال</th><th>الفيديو</th><th>ملخص</th></tr></thead><tbody>%s</tbody></table>' % rows
    fqh = ''.join('<details><summary>%s</summary><div>%s</div></details>' % (e(q), e(a)) for q, a in fq)
    j_faq = {"@context":"https://schema.org","@type":"FAQPage","mainEntity":[{"@type":"Question","name":q,"acceptedAnswer":{"@type":"Answer","text":a}} for q,a in fq]}
    j_list = {"@context":"https://schema.org","@type":"ItemList","name":t,"numberOfItems":n,"itemListElement":[
        {"@type":"ListItem","position":i+1,"url":(('%s/articles/%s/' % (BASE, d['slug'])) if d.get('slug') else
          (('%s/watch/%s/' % (BASE, d['watch'])) if d.get('watch') in WATCH_IDS else 'https://www.youtube.com/watch?v='+d['video_id'])),"name":rowname(d)} for i,d in enumerate(lessons)]}
    j_cr = crumbs([('Jessica جيسيكا', BASE+'/'), ('كل الشروحات', BASE+'/learn/'), (t.split(' - ')[0], canon)])
    h1 = 'شرح %s %s %s' % (p['subject'], p['grade'], p['term'].replace('1', 'اول'))
    body = ('</head><body><main>\n<nav aria-label="breadcrumb"><a href="../../">Jessica جيسيكا</a> › <a href="../">كل الشروحات</a></nav>\n'
      '<h1>%s</h1>\n<p>%s</p>\n<h2>الدروس</h2>\n%s\n<h2>أسئلة شائعة</h2>\n%s\n'
      '%s<nav class="pn"><a href="../../articles/grade-%d/">مركز مقالات %s</a> <a href="../../watch/#grade-%d">فيديوهات الصف</a> <a href="../../welcome/">عن جيسيكا</a> <a href="../">كل الشروحات</a></nav>\n'
      '<p class="cta">%s <a href="%s">التطبيق</a> · <a href="%s">القناة</a></p>\n</main></body></html>\n') % (
      e(h1), e(intro(p, n, na)), table, fqh, quizline(p) + blogline(p) + hub_review_line(p) + playlist_line(p), p['gnum'], e(p['grade']), p['gnum'], e(CTA_AI), APP, CHANNEL)
    return lang_en(head(t, m, canon) + jld(j_faq) + '\n' + jld(j_list) + '\n' + jld(j_cr) + '\n' + body)
# The term-review pages, by grade (idea 317). /learn/ is where a student lands in
# exam season and it never named them; only the pages that exist are listed.
REVIEW_PAGES = [(1, 'review-t1-primary-1', 'أولى ابتدائي'),
                (7, 'review-t1-prep-1', 'أولى إعدادي'),
                (8, 'review-t1-prep-2', 'تانية إعدادي'),
                (9, 'review-t1-prep-3', 'تالتة إعدادي')]


def term_review_line():
    here = os.path.dirname(os.path.abspath(__file__))
    root = os.path.join(here, '..', '..')
    live = [(slug, name) for _g, slug, name in REVIEW_PAGES
            if os.path.exists(os.path.join(root, 'public', 'articles', slug, 'index.html'))]
    if not live:
        return ''
    return '<p class="term-review">مراجعة الترم الأول في الإنجليزي: ' + ' · '.join(
        '<a href="../articles/%s/">%s</a>' % (slug, e(name)) for slug, name in live) + '</p>'


def build_index(built):
    canon = BASE + '/learn/'; t = 'شروحات مجانية لكل صف وترم | جيسيكا'
    m = 'كل شروحات جيسيكا المجانية مرتبة بالصف والمادة والترم: فيديو ومقال لكل درس على كتاب الوزارة الرسمي، مع أسئلة تجرّب بيها نفسك بإجاباتها.'
    lis = ''.join('<li><a href="%s/">%s</a> (%d درس)</li>' % (p['slug'], e(title(p).split(' - ')[0]), n) for p, n in built)
    j_list = {"@context":"https://schema.org","@type":"ItemList","name":t,"numberOfItems":len(built),"itemListElement":[
        {"@type":"ListItem","position":i+1,"url":'%s/learn/%s/' % (BASE, p['slug']),"name":title(p).split(' - ')[0]} for i,(p,n) in enumerate(built)]}
    j_cr = crumbs([('Jessica جيسيكا', BASE+'/'), ('كل الشروحات', canon)])
    more = 'باقي الصفوف عندها شروحات مكتوبة كمان: ' + ' · '.join('<a href="../articles/%s/">%s</a>' % (slug, e(name)) for slug, name in MORE_GRADES)
    body = ('</head><body><main>\n<nav aria-label="breadcrumb"><a href="../">Jessica جيسيكا</a></nav>\n<h1>شروحات جيسيكا المجانية</h1>\n'
      '<p>%s</p>\n<ul>%s</ul>\n<p class="more-grades">%s</p>\n%s<p class="share"><a href="https://wa.me/?text=%s" target="_blank" rel="noopener">شارك على واتساب</a></p>\n<nav class="pn"><a href="../articles/">كل المقالات</a> <a href="../watch/">كل دروس الفيديو</a> <a href="../welcome/">عن جيسيكا</a></nav>\n'
      '<p class="cta">%s <a href="%s">التطبيق</a> · <a href="%s">القناة</a></p>\n</main></body></html>\n') % (e(m), lis, more, term_review_line(), quote(t + ' ' + canon, safe=''), e(CTA_AI), APP, CHANNEL)
    return lang_en(head(t, m, canon) + jld(j_list) + '\n' + jld(j_cr) + '\n' + body)
def main():
    a = sys.argv[1:]; dds = [a[i+1] for i,x in enumerate(a) if x == '--data']
    out = a[a.index('--out')+1]; lm = a[a.index('--lastmod')+1]; sm = a[a.index('--sitemap-out')+1] if '--sitemap-out' in a else None
    vf = a[a.index('--videos')+1] if '--videos' in a else DEFAULT_VIDEOS; held = '--include-held' in a
    ls = []
    for dd in dds:
        for fn in sorted(glob.glob(os.path.join(dd, '*.json'))): ls.append(json.load(open(fn, encoding='utf-8')))
    built = []
    vids = json.load(open(vf, encoding='utf-8')) if vf else []
    byvid = {d['video_id']: d for d in ls}
    for p in PAGES:
        if p.get('hold') and not held: continue
        lessons = sorted([d for d in ls if d['slug'].startswith(p['prefix'])], key=lambda d: (d['unit'], d['lesson']))
        seen = {(d.get('unit'), d.get('lesson')) for d in lessons}
        for v in vids:
            if v['page'] == p['slug'] and (v.get('unit'), v.get('lesson')) not in seen:
                lessons.append({'video_id': v['video_id'], 'title': v['title'], 'disp': v.get('disp'), 'unit': v.get('unit', 0), 'lesson': v.get('lesson', 0), 'slug': None, 'watch': v.get('watch'), 'summary': None})
        lessons.sort(key=lambda d: (d['unit'], d['lesson']))
        if not lessons: continue
        os.makedirs(os.path.join(out, p['slug']), exist_ok=True)
        open(os.path.join(out, p['slug'], 'index.html'), 'w', encoding='utf-8').write(build_page(p, lessons)); built.append((p, len(lessons)))
    open(os.path.join(out, 'index.html'), 'w', encoding='utf-8').write(build_index(built))
    if sm:
        urls = [BASE + '/learn/'] + ['%s/learn/%s/' % (BASE, p['slug']) for p, n in built]
        open(sm, 'w').write(''.join('  <url>\n    <loc>%s</loc>\n    <lastmod>%s</lastmod>\n    <changefreq>weekly</changefreq>\n    <priority>0.8</priority>\n  </url>\n' % (u, lm) for u in urls))
if __name__ == '__main__': main()
