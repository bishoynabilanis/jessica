#!/usr/bin/env python3
"""Usage: validate_learn.py OUT_LEARN_DIR  -> prints problems or 'no problems found'"""
import sys, os, re, json, glob
from html.parser import HTMLParser
out = sys.argv[1]; P = []; BASE = 'https://bishoynabilanis.github.io/jessica'
BAD = re.compile(r'mohandes|trend\s*radar|مهندس|ضمان|هتجيب|درجات|\b20\d\d\b')
for f in sorted(glob.glob(out + '/**/index.html', recursive=True)):
    h = open(f, encoding='utf-8').read(); rel = os.path.relpath(f, out)
    t = re.search(r'<title>(.*?)</title>', h, re.S).group(1); md = re.search(r'<meta name="description" content="(.*?)">', h).group(1)
    can = re.search(r'<link rel="canonical" href="(.*?)">', h)
    if len(t) > 60: P.append('%s: title %d chars' % (rel, len(t)))
    if not 130 <= len(md) <= 155: P.append('%s: meta %d chars' % (rel, len(md)))
    if not can or not can.group(1).startswith(BASE + '/learn/'): P.append(rel + ': canonical')
    if 'lang="ar" dir="rtl"' not in h: P.append(rel + ': lang/dir')
    if 'og:title' not in h: P.append(rel + ': og')
    if len(re.findall(r'<h1[ >]', h)) != 1: P.append(rel + ': h1 count')
    if BAD.search(re.sub(r'<script.*?</script>|<style.*?</style>', '', h, flags=re.S)): P.append(rel + ': forbidden/unsourced term ' + BAD.search(h).group(0))
    for m in re.findall(r'<script type="application/ld\+json">\n(.*?)\n</script>', h, re.S):
        try: j = json.loads(m)
        except Exception as x: P.append('%s: bad json-ld %s' % (rel, x)); continue
        if j['@type'] == 'FAQPage' and not 4 <= len(j['mainEntity']) <= 6: P.append(rel + ': faq count')
    types = re.findall(r'"@type": "(FAQPage|ItemList|BreadcrumbList)"', h)
    if rel != 'index.html':
        ps = re.search(r'<h1>.*?</h1>\s*<p>(.*?)</p>', h, re.S).group(1); w = len(re.sub('<[^>]+>', '', ps).split())
        if not 60 <= w <= 90: P.append('%s: intro %d words' % (rel, w))
        if set(types) != {'FAQPage', 'ItemList', 'BreadcrumbList'}: P.append(rel + ': schema set')
        if 'youtube.com/watch?v=' not in h or '../../welcome/' not in h or 'youtube.com/@JessicaEduEG' not in h or 'الذكاء الاصطناعي' not in h: P.append(rel + ': missing links/CTA/AI line')
        if not re.search(r'<h1>شرح ', h): P.append(rel + ': h1 wording')
    for a in re.findall(r'href="(\.\./[^"]*)"', h):
        pass
for f in sorted(glob.glob(out + '/*/index.html')):
    h = open(f, encoding='utf-8').read(); rows = h.count('<tr><td>'); n = int(re.search(r'الدروس المتاحة دلوقتي: (\d+) درس', h).group(1)); ml = re.search(r'content="[^"]*?(\d+) درس', h)
    if rows != n + 0 and rows != n + 0: P.append('%s: lesson count %d != rows %d' % (os.path.basename(os.path.dirname(f)), n, rows))
print('\n'.join(P) if P else 'no problems found')
