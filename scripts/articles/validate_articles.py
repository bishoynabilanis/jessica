#!/usr/bin/env python3
"""Validate generated article pages against spec v1. Usage: validate_articles.py DIR DATA_DIR
Exit 1 with one line per problem; prints 'articles: no problems found' on success."""
import sys, os, re, json, glob, html as H, subprocess
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from build_articles import ex, lang_en, PRINT_JS, FB, word_count, reading_minutes
TZ = r'^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:[+-]\d\d:\d\d|Z)$'
GN = {'خامسة ابتدائي': 5, 'أولى إعدادي': 7, 'تانية إعدادي': 8, 'تالتة إعدادي': 9}
def git_day(path):
    try:
        out = subprocess.run(['git', 'log', '-1', '--format=%cs', '--', path], capture_output=True, text=True).stdout.strip()
        if re.match(r'^\d{4}-\d{2}-\d{2}$', out): return out
    except Exception: pass
    return None

def check(out, dd):
    P = []
    known = {json.load(open(f2, encoding='utf-8'))['slug'] for f2 in glob.glob(os.path.join(dd, '*.json'))}
    for fn in sorted(glob.glob(os.path.join(dd, '*.json'))):
        d = json.load(open(fn, encoding='utf-8')); s = d['slug']; f = os.path.join(out, s, 'index.html'); g = GN[d['grade']]
        if not os.path.exists(f): P.append(s + ' page missing'); continue
        h = open(f, encoding='utf-8').read()
        t = re.search(r'<title>(.*?)</title>', h, re.S); h1 = re.findall(r'<h1[^>]*>(.*?)(?:<span class="badge">.*?)?</h1>', h, re.S)
        if not t or H.unescape(t.group(1)) != d['title']: P.append(s + ' <title> differs from video title')
        if len(h1) != 1 or H.unescape(re.sub(r'<[^>]+>', '', h1[0])) != d['title']: P.append(s + ' h1 differs from video title')
        if re.match(r'[A-Za-z0-9]', d['title']) and '<h1><span dir="ltr" lang="en">' not in h: P.append(s + ' h1 English run not isolated ltr')
        if '<span dir="ltr">' in h: P.append(s + ' ltr span missing lang="en"')
        md = re.search(r'name="description" content="([^"]*)"', h)
        if not md or not 120 <= len(H.unescape(md.group(1))) <= 160: P.append(s + ' meta description not 120-160')
        if ('<link rel="canonical" href="https://bishoynabilanis.github.io/jessica/articles/%s/">' % s) not in h: P.append(s + ' canonical wrong')
        blocks = re.findall(r'<script type="application/ld\+json">\n(.*?)\n</script>', h, re.S); types = []
        for b in blocks:
            try: o = json.loads(b); types.append(o['@type'])
            except Exception: P.append(s + ' JSON-LD does not parse'); continue
            if o['@type'] == 'VideoObject' and not re.match(TZ, o.get('uploadDate', '')): P.append(s + ' uploadDate lacks timezone')
            if o['@type'] == 'Article':
                dm = o.get('dateModified', '')
                if not re.match(r'^\d{4}-\d{2}-\d{2}$', dm): P.append(s + ' Article dateModified missing or not YYYY-MM-DD')
                else:
                    exp = d.get('dateModified') or git_day(fn) or d['upload_date'][:10]
                    if dm != exp: P.append(s + ' Article dateModified %s differs from content change %s' % (dm, exp))
                expm = reading_minutes(d)
                if o.get('timeRequired') != 'PT%dM' % expm: P.append(s + ' Article timeRequired %r differs from expected PT%dM' % (o.get('timeRequired'), expm))
                if o.get('wordCount') != word_count(d): P.append(s + ' Article wordCount %r differs from data count' % (o.get('wordCount'),))
        if sorted(types) != ['Article', 'BreadcrumbList', 'VideoObject']: P.append(s + ' needs Article+VideoObject+BreadcrumbList, got %s' % types)
        body = re.sub(r'<script type="application/ld\+json">.*?</script>', '', h, flags=re.S)
        if PRINT_JS not in h: P.append(s + ' print script missing')
        body = body.replace(PRINT_JS, '')
        if '<script' in body or re.search(r'\son\w+=', body) or 'javascript:' in body: P.append(s + ' script or event handler in body')
        if 'class="printbtn"' not in h or '>اطبع المقال بالإجابات</button>' not in h: P.append(s + ' print button missing')
        if '@media print' not in h: P.append(s + ' print stylesheet missing')
        if ('src="https://www.youtube-nocookie.com/embed/%s"' % d['video_id']) not in h or 'loading="lazy"' not in h: P.append(s + ' lazy embed missing')
        if 'referrerpolicy="strict-origin-when-cross-origin"' not in re.search(r'<iframe[^>]*>', h).group(0): P.append(s + ' iframe referrerpolicy missing')
        order = ['aria-label="breadcrumb"', '<h1', '<iframe', '<h2>هتعرف إيه', '<h2>فكّر الأول', '<h2>الشرح خطوة', '<h2>غلطة شائعة', '<h2>جرّب بنفسك', '<h2>اتأكد إنك فهمت', '<h2>الخلاصة', '<p>المصدر:']
        pos = [h.find(k) for k in order]
        if -1 in pos or pos != sorted(pos): P.append(s + ' section order/presence wrong')
        answers = [st['complete_answer'] for st in d['steps'] if st['complete_answer']] + [q['answer'] for q in d['practice']] + [q['answer'] for q in (d.get('listening_check') or {}).get('items', [])] + [d['self_explain_answer']]
        for a in answers:
            if ('<details><summary>%s</summary><div>%s</div></details>' % (H.escape(a['summary']), lang_en(ex(a['answer_html'])))) not in h: P.append(s + ' answer not hidden in <details>: ' + re.sub('<[^>]+>', '', a['answer_html'])[:25])
        for k in ('prev', 'next'):
            if d[k] and d[k] not in known: P.append(s + ' %s points to unknown lesson %s' % (k, d[k]))
            if d[k] and ('rel="%s" href="../%s/"' % (k, d[k])) not in h: P.append(s + ' %s link missing' % k)
            if not d[k] and ('rel="%s"' % k) in h: P.append(s + ' unexpected %s link' % k)
        if ('href="../grade-%d/"' % g) not in h or 'href="../">' not in h: P.append(s + ' hub links missing')
        if re.search(r'written by AI|generated by AI|created by AI|AI-generated|AI-written|اتكتب بالذكاء|كُتب بالذكاء|أُنشئ بالذكاء|أُنتج بالذكاء', re.sub(r'<script.*?</script>|<style.*?</style>', '', h, flags=re.S)): P.append(s + ' mentions AI')
        exs = d['practice'] + (d.get('listening_check') or {}).get('items', [])
        if len(re.findall(r'<small class="tag">[^<]+</small>', h)) != len(exs): P.append(s + ' exercise origin labels count differs from exercises')
        for lab in {q['origin_label'] for q in exs}:
            if h.count('<small class="tag">%s</small>' % H.escape(lab)) != sum(1 for q in exs if q['origin_label'] == lab): P.append(s + ' origin label mismatch: ' + lab)
        for m_ in re.finditer(r'<span dir="ltr" lang="en"( class="[^"]*")?>([^<]*)</span>', re.sub(r'<h1>.*?</h1>', '', body, flags=re.S)):
            if len(m_.group(2).split()) >= 4 and m_.group(1) != ' class="ex"': P.append(s + ' English sentence inline, not on its own ltr line: ' + m_.group(2)[:30])
        if body.count('class="qrow"') != len(exs): P.append(s + ' exercise number marker rows missing')
        if d.get('listening_check') and H.escape(d['listening_check']['title']) not in h: P.append(s + ' listening section missing')
        if d.get('note_html') and lang_en(ex(d['note_html'])) not in h: P.append(s + ' note missing')
        c = d['cta']
        if c['text_html'] not in h or ('href="%s"' % c['app_url']) not in h or ('href="%s"' % c['channel_url']) not in h: P.append(s + ' final CTA missing')
        if 'href="%s"' % FB not in h: P.append(s + ' facebook page link missing')
        if '<a class="skip" href="#main">' not in h or '<main id="main">' not in h: P.append(s + ' skip-to-content link missing')
        if ('<p class="rt">⏱ قراءة حوالي %d دقايق</p>' % reading_minutes(d)) not in h: P.append(s + ' reading-time label missing or wrong')
    for gdir in glob.glob(os.path.join(out, 'grade-*', 'index.html')) + [os.path.join(out, 'index.html')]:
        if not os.path.exists(gdir): P.append(gdir + ' hub missing')
    return P
if __name__ == '__main__':
    p = check(sys.argv[1], sys.argv[2])
    print('\n'.join(p) if p else 'articles: no problems found'); sys.exit(1 if p else 0)
