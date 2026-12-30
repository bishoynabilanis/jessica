import html,urllib.parse
APP='https://bishoynabilanis.github.io/jessica/'
CH='https://www.youtube.com/@JessicaEduEG'
CSS='''body{font-family:"Noto Naskh Arabic","Noto Sans Arabic",Arial,sans-serif;background:#fffdf5;color:#1d2b3a;margin:0;line-height:2;font-size:19px}
main{max-width:760px;margin:0 auto;padding:18px}
h1{font-size:28px;color:#0b7d6e;line-height:1.5;margin:.2em 0}
h2{font-size:23px;color:#3b4fd8;border-right:6px solid #3b4fd8;padding-right:10px;margin-top:1.6em}
.tag{background:#6b7cff;color:#fff;border-radius:8px;padding:2px 12px;font-size:15px;display:inline-block}
.box{background:#eef3ff;border-radius:12px;padding:10px 16px;margin:12px 0}
.en{direction:ltr;text-align:left;font-family:"Noto Sans",Arial,sans-serif;background:#fff;border:1px solid #d6dcf5;border-radius:10px;padding:6px 14px;margin:8px 0}
.page{color:#777;font-size:15px}
table{border-collapse:collapse;width:100%}td,th{border:1px solid #cfd6ee;padding:6px 10px;text-align:right;vertical-align:top}
td.e{direction:ltr;text-align:left;font-family:"Noto Sans",Arial,sans-serif}
.cta{background:#e6f7f1;border:2px solid #0b7d6e;border-radius:14px;padding:12px 18px;margin:22px 0}
.cta a{display:inline-block;background:#0b7d6e;color:#fff;text-decoration:none;border-radius:10px;padding:6px 16px;margin:4px}
.cta a.s{background:#3b4fd8}.cta a.w{background:#1f9d55}.cta a.f{background:#1877f2}
.skip{position:absolute;top:-70px;right:0;background:#0b7d6e;color:#fff;padding:10px 18px;border-radius:0 0 12px 12px;z-index:9}.skip:focus{top:0}
nav a{color:#3b4fd8}
.printbtn{min-height:44px;padding:0 16px;border-radius:10px;border:1px solid #0b7d6e;background:#fff;color:#0b7d6e;font:inherit;cursor:pointer}
@media print{nav,.crumbs,.cta,.vid,.printbtn{display:none}body{font-size:21px;background:#fff}main{max-width:none}td,th{border:1px solid #000}}
.share{margin:.75rem 0}
.share a,a.share{display:inline-flex;align-items:center;min-height:44px;padding:0 14px;border:1px solid #0b7d6e;border-radius:10px;color:#0b7d6e;text-decoration:none;margin-inline-start:6px}
'''
PRINT_JS='<script>(function(){var b=document.querySelector(".printbtn");if(b){b.addEventListener("click",function(){window.print();});}window.addEventListener("beforeprint",function(){document.querySelectorAll("details:not([open])").forEach(function(d){d.open=true;d.setAttribute("data-pp","1");});});window.addEventListener("afterprint",function(){document.querySelectorAll("details[data-pp]").forEach(function(d){d.open=false;d.removeAttribute("data-pp");});});})();</script>'
def esc(s): return html.escape(s,quote=False)
def escq(s): return html.escape(s)
def cta(title,url):
    t=urllib.parse.quote(title+' '+url)
    u=urllib.parse.quote(url,safe='')
    return f'''<div class="cta"><b>كمّل مع جيسيكا</b><br>
<a href="{APP}">افتح الدرس في تطبيق جيسيكا</a>
<a class="s" href="{CH}?sub_confirmation=1">اشترك في القناة</a>
<a class="f" href="https://www.facebook.com/people/%D8%AC%D9%8A%D8%B3%D9%8A%D9%83%D8%A7-%D9%85%D8%B0%D8%A7%D9%83%D8%B1%D8%A9-%D9%83%D8%AA%D8%A8-%D9%88%D8%B2%D8%A7%D8%B1%D8%A9-%D8%A7%D9%84%D8%AA%D8%B1%D8%A8%D9%8A%D8%A9-%D9%88%D8%A7%D9%84%D8%AA%D8%B9%D9%84%D9%8A%D9%85/61597390977074/">تابع صفحة فيسبوك</a>
<a class="w" href="https://wa.me/?text={t}">شارك الدرس مع صاحبك</a>
<a class="f" href="https://www.facebook.com/sharer/sharer.php?u={u}">شارك على فيسبوك</a></div>'''
import re as _re
LAT=_re.compile(r"[A-Za-z][A-Za-z0-9'’ /+&;.,-]*[A-Za-z0-9'][.,?!:;]?|[A-Za-z][.,?!:;]?")
def bidi(h):
    parts=_re.split(r'(<[^>]+>)',h); out=[]; skip=False
    for p in parts:
        if p.startswith('<'):
            if 'class="en"' in p or 'class="e"' in p: skip=True
            elif p.startswith('</div>') or p.startswith('</td>'): skip=False
            out.append(p)
        else:
            out.append(p if skip else LAT.sub(lambda m:'<bdi dir="ltr">'+m.group(0)+'</bdi>',p))
    return ''.join(out)
def page(slug,title,h1,meta,badge,body,url,navigation=''):
    body=bidi(body); h1=h1
    return f'''<!DOCTYPE html>
<html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="index,follow,max-image-preview:large">
<title>{escq(title)}</title>
<meta name="description" content="{escq(meta)}">
<meta property="og:title" content="{escq(title)}"><meta property="og:description" content="{escq(meta)}"><meta property="og:url" content="{url}"><meta property="og:type" content="article">
<meta property="og:image" content="{ogimg(slug)}"><meta name="twitter:card" content="summary_large_image">
<link rel="canonical" href="{url}"><style>{CSS}</style></head><body><a class="skip" href="#main">تخطَّ إلى الشرح</a><main id="main">
<nav><a href="{APP}">كل الدروس في تطبيق جيسيكا</a>{navigation}</nav>
<span class="tag">{esc(badge)}</span><h1>{bidi(esc(h1))}</h1>
<p><button type="button" class="printbtn">اطبع المقال</button></p>
{vlink(slug)}{body}{cta(h1,url)}
{PRINT_JS}
</main></body></html>'''
def en(s): return f'<div class="en">{esc(s)}</div>'
def tbl(rows,head=None):
    h=''.join(f'<th>{esc(x)}</th>' for x in head) if head else ''
    r=''.join('<tr>'+''.join(f'<td class="e">{esc(c)}</td>' if re_en(c) else f'<td>{esc(c)}</td>' for c in row)+'</tr>' for row in rows)
    return f'<table>{"<tr>"+h+"</tr>" if h else ""}{r}</table>'
def re_en(c):
    import re; return not re.search(r'[\u0600-\u06FF]',c)
BASE='https://bishoynabilanis.github.io/jessica/articles/'
SITE='https://bishoynabilanis.github.io/jessica/'
NOWATCH={'p1-t1-u5-l3','p1-t1-u6-l1','p1-t1-u6-l3'}
VID={'p1-t1-u1-l1': 'LbBmIQUTChI', 'p1-t1-u1-l3': 'iFSsxZw9ZnA', 'p1-t1-u2-l1': 'jAUwEbWdQcI', 'p1-t1-u2-l3': 'pT1qK39vS3Y', 'p1-t1-u3-l1': 'U0CkFqoqTuU', 'p1-t1-u3-l3': 'xupg1JbBi6A', 'p1-t1-u4-l1': 'EPdnqldUms0', 'p1-t1-u4-l3': 'rNhAj6lC_-s', 'p1-t1-u5-l1': '7AWbM3N9e_Y', 'p1-t1-u5-l3': 'T9YYmbIcrIs', 'p1-t1-u6-l1': '84UsZyiNQRg', 'p1-t1-u6-l3': 'kqId0QrKuX8', 'p2-t1-u1-l1': 'LInzaqv7aAU', 'p2-t1-u1-l2': 'rIROD8FZato', 'p2-t1-u2-l1': 'Fm2WquVX1OM', 'p2-t1-u2-l2': 'evFNMiEvpB4', 'p2-t1-u3-l1': 'MUTiIRpYlMU', 'p2-t1-u3-l2': 'OgWmdxmfRZQ', 'p2-t1-u4-l1': 'b0UIYFrZFyc', 'p2-t1-u4-l2': 'cpeeiTuE-2U', 'p2-t1-u5-l1': 'HqLBni7YPFU', 'p2-t1-u5-l2': '8n0gCLwIdOM', 'p2-t1-u6-l1': 'JxXhwlrwwgI', 'p2-t1-u6-l2': 'dQDKtMEI_54', 'p3-t1-u1-l1': 'T6dPp2Xeeq8', 'p3-t1-u1-l2': 'AUaOTKHRRVU', 'p3-t1-u1-l3': 'qh3bc7Shxks', 'p3-t1-u1-l4': '5ylCiT2VUdA', 'p3-t1-u1-l5': '5nG7ihGMvdo', 'p3-t1-u1-l6': '4Bad3Sh9MIk', 'p3-t1-u2-l1': '0YrgpmDW3QI', 'p3-t1-u2-l2': 'dro0bkrZ_KI', 'p3-t1-u2-l3': '9i-WHftui0M', 'p3-t1-u2-l4': 'FiJjHqzmhSc', 'p3-t1-u2-l5': 'MI0OEl4pNpA', 'p3-t1-u3-l1': 'mRPjhVqIHDQ', 'p3-t1-u3-l2': '3q6ifVigbZY', 'p3-t1-u3-l3': '-Va9nQKFvNU', 'p3-t1-u3-l4': 'pDQqdJnNgq0', 'p3-t1-u3-l5': 'xwjpVJaid_8', 'p3-t1-u3-l6': 'ATILNyhJNA4', 'p3-t1-u4-l1': 'RIXONYBiTI4', 'p3-t1-u4-l2': 'jd8Bcsr2cv8', 'p3-t1-u4-l3': 'j2dNSVBcp1I', 'p3-t1-u4-l4': 'l9kjEG-6EcA', 'p3-t1-u5-l1': 'bPrHq0AV1pQ', 'p3-t1-u5-l2': '2DY4Ux1S9TQ', 'p3-t1-u5-l3': 'SDCk0QeVfDY', 'p3-t1-u5-l4': 'dN6LWoU8_ZI', 'p3-t1-u6-l1': 'gEsggZhdHEE', 'p3-t1-u6-l2': 'bx638IlEREk', 'p3-t1-u6-l3': '2armzHbf2v4', 'p3-t1-u6-l4': '3OyKlbAs3qU', 'pr1-t1-u1-l1': 'TSWyD96p53o', 'pr1-t1-u1-l2': 'sGkkuMPk2OY', 'pr1-t1-u1-l3': 'Elth3DzRR28', 'pr1-t1-u1-l4': 'hpw1DZPs9oU', 'pr1-t1-u2-l1': 'lB1Mzes8Z6M', 'pr1-t1-u2-l2': 'cSnCctRAHqw', 'pr1-t1-u2-l3': '3DSF5rLoBqY', 'pr1-t1-u2-l4': 'v2CmzdyePbI', 'pr1-t1-u3-l1': 'TYzMc3lUdAI', 'pr1-t1-u3-l2': 'GQ6VUVNMfXg', 'pr1-t1-u3-l3': 'HTc1cHcsIF4', 'pr1-t1-u3-l4': 'L9_XQ_bUtSs', 'pr1-t1-u4-l1': 'y4CBNKiC62Y', 'pr1-t1-u4-l2': '_IIkZ35cRGA', 'pr1-t1-u4-l3': 'CLku-tCW5us', 'pr1-t1-u4-l4': 'kUZE4q4ACDE', 'pr1-t1-u5-l1': 'qllquReU0p8', 'pr1-t1-u5-l2': '9kpMsnrW2Eo', 'pr1-t1-u5-l3': '7CxzsO0c0VU', 'pr1-t1-u5-l4': 'rIU_prs57c4', 'pr1-t1-u6-l1': '6tZv9GEaMYI', 'pr1-t1-u6-l2': 'jCengpgMedw', 'pr1-t1-u6-l3': 'rtOEAGb80Ec', 'pr1-t1-u6-l4': '6tGg0v9MaYM', 'pr2-t1-u1-l1': '0y8BlLyEcvM', 'pr2-t1-u1-l2': 'OANOYUd6Y10', 'pr2-t1-u1-l3': 'bmBTuvpbvhg', 'pr2-t1-u1-l4': 'lPKMuWZkiOM', 'pr2-t1-u2-l1': '2Fa_pN5VVlk', 'pr2-t1-u2-l2': 'ehnSjWgbcog', 'pr2-t1-u2-l3': 'yICraYIXiGQ', 'pr2-t1-u2-l4': 'dUvAtccFxb4', 'pr2-t1-u3-l1': '-vgWQ9vXHEo', 'pr2-t1-u3-l2': 'S0i7fQw5BwM', 'pr2-t1-u3-l3': 'K78q2pQTbWo', 'pr2-t1-u3-l4': 'iZjn5Prp31s', 'pr2-t1-u3-l5': 'ULH5VRZnPgQ', 'pr2-t1-u3-l6': '5qIhg06bt3Q', 'pr2-t1-u4-l1': 'rJxpWpeypNI', 'pr2-t1-u4-l2': 'E-u1i_fCDH4', 'pr2-t1-u4-l3': '03JjWp4Dxug', 'pr2-t1-u4-l4': 'uo6463PAOTs', 'pr2-t1-u4-l5': 'QsVbjPqVQfI', 'pr2-t1-u4-l6': '2h-n-d4L-LE', 'pr2-t1-u5-l1': 'qVuK-3bUJxk', 'pr2-t1-u5-l2': 'l4X4qQELjNY', 'pr2-t1-u5-l3': 'V93Q-kpmGEM', 'pr2-t1-u5-l4': 'SS6hKqXbHmg', 'pr2-t1-u5-l5': 'InP94P-rWjQ', 'pr2-t1-u5-l6': 'oZ_8o8tnFzg', 'pr2-t1-u6-l1': 'ZQCMpyflci8', 'pr2-t1-u6-l2': '9-uGnO56xvc', 'pr2-t1-u6-l3': 'ZP2zZLQkInc', 'pr2-t1-u6-l4': 'eiqx4O8_uL8', 'pr2-t1-u6-l5': 'fxQgdbMGM6I', 'pr2-t1-u6-l6': 'BRmW2Xsz-ig'}
def ogimg(slug):
    if slug in VID: return 'https://i.ytimg.com/vi/%s/hqdefault.jpg' % VID[slug]
    return SITE + 'og.jpg'
def vlink(slug):
    if slug in NOWATCH or slug not in VID: u='https://youtu.be/'+VID.get(slug,'')
    else: u=SITE+'watch/'+slug+'/'
    return '<p class="box"><a href="'+u+'">شاهد فيديو الدرس</a></p>'

SRC='كتاب اللغة الإنجليزية، الصف الثالث الإعدادي، الترم الأول (وزارة التربية والتعليم)'
# ---------- L2
b2=f'''<p class="box"><b>موضوع القواعد:</b> المضارع التام المبني للمعلوم والمبني للمجهول (<bdi dir="ltr">Present Perfect Active and Passive</bdi>).<br><b>الخلاصة:</b> في الدرس ده بتتعلم المضارع التام (Present Perfect) بشكلين: المبني للمعلوم وبيتكوّن من <b>have / has + التصريف التالت</b>، والمبني للمجهول وبيتكوّن من <b>have / has + been + التصريف التالت</b>. وكمان بتتعلم الفرق بين <b>since</b> و<b>for</b>. الدرس في كتاب الوزارة صفحة 16 و17.</p>
<h2>1) المضارع التام المبني للمعلوم (Active)</h2>
<p>بنستخدم <b>have / has + past participle</b> (ده التصريف التالت للفعل) في تلات حالات، زي ما الكتاب بيقول بالظبط:</p>
<ul><li>نتكلم عن أفعال أو تجارب حصلت في وقت مش محدد في الماضي.</li><li>نتكلم عن أفعال بدأت في الماضي ولسه مستمرة لحد دلوقتي.</li><li>نتكلم عن أفعال خلصت من وقت قريب.</li></ul>
<p>أمثلة الكتاب:</p>{en("I have already done my homework.")}{en("She has finished her work.")}
<p>لاحظ في الأمثلة: <b>I</b> جاي معاها <b>have</b>، و<b>She</b> جاي معاها <b>has</b>. وبعد have / has الفعل بيجي في التصريف التالت: done و finished.</p>
<p class="page">المصدر: الكتاب ص 17، صندوق Tip</p>
<h2>2) المضارع التام المبني للمجهول (Passive)</h2>
<p>بنستخدم المبني للمجهول لما الأهم هو اللي حصل له الفعل مش اللي عمله. الشكل في الكتاب: <b>have / has + been + the past participle</b>.</p>
{en("The homework has been done.")}{en("The Pyramids have been visited.")}
<p>قارن: I have already done my homework (أنا عملت الواجب) ← The homework has been done (الواجب اتعمل). الفاعل اختفى وبقى الاهتمام بالواجب نفسه. ولاحظ إن <b>The Pyramids</b> جمع فجه معاه <b>have</b>، و<b>The homework</b> مفرد فجه معاه <b>has</b>.</p>
<h2>3) since و for</h2>
<p>الكتاب بيدّيك قاعدتين سريعتين:</p>
<ul><li><b>Since + نقطة زمنية</b> (وقت بدأ منه الحدث): {esc("I've spoken English since 1992.")}</li><li><b>For + مدة زمنية</b> (الحدث استمر قد إيه): {esc("I've spoken English for 20 years.")}</li></ul>
<p>يعني since بتقولك الحدث بدأ إمتى، وfor بتقولك استمر قد إيه.</p>
<h2>4) خطوات تحل بيها أي سؤال في الدرس</h2>
<ol><li>شوف في الجملة فاعل مفرد ولا جمع (I / She / The Pyramids) علشان تختار have ولا has.</li><li>اسأل نفسك: الفاعل هو اللي عمل الفعل ولا الفعل اتعمل فيه؟ لو عمله، التصريف التالت مباشرة. لو اتعمل فيه، ضيف been قبل التصريف التالت.</li><li>لو الجملة فيها since أو for، يبقى ده مضارع تام.</li></ol>
<h2>5) جرّب بنفسك</h2>
<p>بعد ما تفهم القاعدة، حل تمارين الكتاب صفحة 17: Language in use تمرين 6 و7 و8.</p>'''
p2=page('pr3-t1-u1-l2','Self-Discovery اكتشاف الذات | الصف الثالث الإعدادي | الترم الأول | الوحدة 1 الدرس 2','شرح Self-Discovery | الصف الثالث الإعدادي | الترم الأول | الوحدة 1 | الدرس 2','شرح كامل للمضارع التام المبني للمعلوم والمبني للمجهول مع since و for وتدريبات الكتاب بالإجابات. المصدر: '+SRC+'، ص 16-17.','الصف الثالث الإعدادي · الترم الأول · الوحدة 1 · الدرس 2',b2,BASE+'pr3-t1-u1-l2/')
# ---------- L3
b3=f'''<p class="box"><b>الخلاصة:</b> الدرس قصة اسمها <b>The Mirror Moment</b> عن نور في أول يوم في الصف التاسع. نور متوترة وعايزة تندمج، وبعدين بتكتشف إن اختلافها هو قوتها. هتتعلم كلمات: curious, values, adjusting, confident, strong, adjust. الدرس في الكتاب ص 18 و19.</p>
<h2>1) القصة في سطر</h2>
<p>نور في أول يوم في الصف التاسع بتحس إنها مختلفة وعايزة تندمج، وفي الآخر بتكتشف إن اختلافها هو قوتها.</p>
<p class="page">المصدر: الكتاب ص 18، نص القراءة</p>
<h2>2) جمل مهمة من النص</h2>
{en("Nour stood in front of the mirror, adjusting her blazer for the fifth time.")}
{en("She loved drawing faces—not perfect ones, but real ones.")}
{en("Create your Identity Map. Show us who you are — your dreams, values, and challenges.")}
{en("being different is your strength.")}
<h2>3) كلمات الدرس (تعريفات الكتاب ص 19)</h2>
{tbl([["curious","فضولي","interested in discovering new things"],["values","القيم","the beliefs and principles that guide how we live"],["adjusting","بيظبط / بتظبط","changing something a little to make it better"],["confident","واثق","feeling sure about your abilities, qualities or decisions"]],["الكلمة","المعنى بالعربي","تعريف الكتاب"])}
<h2>4) جرّب بنفسك</h2>
<p>حل تمارين الكتاب صفحة 19: تمرين 6 (اختار الإجابة الصح) وتمرين 9 (كمّل الجمل).</p>'''
p3=page('pr3-t1-u1-l3','The Mirror Moment لحظة المرايا | الصف الثالث الإعدادي | الترم الأول | الوحدة 1 الدرس 3','شرح The Mirror Moment | الصف الثالث الإعدادي | الترم الأول | الوحدة 1 | الدرس 3','شرح قصة The Mirror Moment بالعربي مع كلمات الدرس وتعريفاتها وتدريبات الكتاب بالإجابات. المصدر: '+SRC+'، ص 18-19.','الصف الثالث الإعدادي · الترم الأول · الوحدة 1 · الدرس 3',b3,BASE+'pr3-t1-u1-l3/')
# ---------- L6
b6=f'''<p class="box"><b>الخلاصة:</b> الدرس ده عن كتابة <b>فقرة وصفية</b> (<bdi dir="ltr">Descriptive Paragraph</bdi>) بعنوان "<bdi dir="ltr">What I Stand For</bdi>". هتتعلم ترتيب الفقرة: <bdi dir="ltr">Topic Sentence</bdi> ثم <bdi dir="ltr">Explanation</bdi> ثم <bdi dir="ltr">Evidence / Example</bdi> ثم <bdi dir="ltr">Ending Sentence</bdi>، وتستخدم المضارع التام وكلمات الربط <bdi dir="ltr">and</bdi>، <bdi dir="ltr">because</bdi>، <bdi dir="ltr">so</bdi>، <bdi dir="ltr">also</bdi>. الدرس في الكتاب ص 24.</p>
<h2>1) إيه المطلوب منك؟</h2>
<p>مهمة الكتاب: فكّر في القيم المهمة بالنسبة لك. إنت بتؤمن بإيه؟ واكتب فقرة من (110) كلمة تشرح فيها إنت بتؤمن بإيه، وإزاي أثبتّ القيم دي بأفعالك، وليه هي مهمة لهويتك.</p>
<h2>2) أجزاء الفقرة (من تعريفات الكتاب)</h2>
{tbl([["Topic Sentence","الجملة الافتتاحية: اكتب جملة واضحة عن اللي إنت بتوصفه."],["Explanation","الشرح: ادّي تفاصيل أكتر عن الموضوع علشان القارئ يفهم."],["Evidence / Example","الدليل أو المثال: استخدم الصفات والحواس عشان توصف وتدي أمثلة."],["Ending Sentence","الجملة الختامية: جملة أخيرة بترجع لموضوعك أو بتعبّر عن مشاعرك."]],["الجزء","المعنى"])}
<h2>3) مقتطفات من الفقرة النموذجية في الكتاب</h2>
<p><b>Topic Sentence:</b></p>{en("I stand for kindness, honesty, and responsibility, and these values have shaped my personal identity.")}
<p>الجملة دي بتقول الموضوع من أول سطر: القيم اللي واقف عليها. وفيها مضارع تام: have shaped.</p>
<p><b>Evidence / Example:</b></p>{en("For example, I have helped my classmates with their work, and I have shared my notes with friends who have been absent.")}{en("I have been trusted by my teachers because I have always completed my tasks honestly.")}
<p>هنا الكاتب بيدّي أمثلة من حياته. لاحظ المضارع التام المبني للمعلوم (I have helped) والمبني للمجهول (I have been trusted)، وكلمة <b>because</b> بتربط السبب.</p>
<p><b>Ending Sentence:</b></p>{en("These actions and choices have been important in my life, and they have shown that kindness and honesty are strong parts of my identity.")}
<p class="page">المصدر: الكتاب ص 24، قسم الكتابة</p>
<h2>4) كلمات الربط (من الكتاب)</h2>
<p><b>and</b> للإضافة، <b>because</b> للسبب، <b>so</b> للنتيجة، <b>also</b> بمعنى "كمان". الكتاب بيطلب كمان تحط 6 كلمات على الأقل من القايمة دي في فقرتك:</p>
{en("background - popular - self-discovery - unique - value - confident - strong - honesty - honest")}
<h2>5) خطوات تكتب بيها فقرتك</h2>
<ol><li>اختار قيمة أو تلاتة بتؤمن بيها (زي ما الكتاب عمل: kindness, honesty, responsibility).</li><li>اكتب جملة افتتاحية فيها القيم.</li><li>اكتب مثال حقيقي حصل معاك، واستخدم المضارع التام، وربط بين الأفكار بـ and و because.</li><li>اختم بجملة بترجع للقيم وتقول إنها جزء من هويتك.</li><li>عدّ الكلمات: المطلوب (110) كلمة، وراجع إنك استخدمت 6 كلمات من القايمة.</li></ol>'''
p6=page('pr3-t1-u1-l6','This Is Me ده أنا | الصف الثالث الإعدادي | الترم الأول | الوحدة 1 الدرس 6','شرح This Is Me: إزاي تكتب فقرة وصفية | الصف الثالث الإعدادي | الترم الأول | الوحدة 1 | الدرس 6','شرح كتابة الفقرة الوصفية What I Stand For خطوة بخطوة مع كلمات الربط والمضارع التام. المصدر: '+SRC+'، ص 24.','الصف الثالث الإعدادي · الترم الأول · الوحدة 1 · الدرس 6',b6,BASE+'pr3-t1-u1-l6/')
for n,p in (('pr3-t1-u1-l2',p2),('pr3-t1-u1-l3',p3),('pr3-t1-u1-l6',p6)):
    open(n+'.html','w',encoding='utf-8').write(p)
print('ok')
