# -*- coding: utf-8 -*-
src=open(__import__('os').path.join(__import__('os').path.dirname(__import__('os').path.abspath(__file__)),'build.py'),encoding='utf-8').read().split('# ---------- L2')[0]
exec(src)
SRC1='كتاب اللغة الإنجليزية، الصف الأول الابتدائي، الترم الأول (وزارة التربية والتعليم)'
# The title YouTube publishes for each lesson's video. The page title has to
# match it, the channel renames videos, and scripts/check-article-title-drift.mjs
# fails the build when it does not, so this is the one place to update.
YT_TITLE = {
    'p1-t1-u1-l1': "التحية والتعارف Greetings | شرح إنجليزي أولى ابتدائي ترم 1 | الوحدة 1",
    'p1-t1-u1-l3': "حواليّا في الفصل | شرح إنجليزي أولى ابتدائي ترم 1 | الوحدة 1",
    'p1-t1-u2-l1': "في الجنينة In the Garden | شرح إنجليزي أولى ابتدائي ترم 1 | الوحدة 2",
    'p1-t1-u2-l3': "الأشكال والألوان | شرح إنجليزي أولى ابتدائي ترم 1 | الوحدة 2",
    'p1-t1-u3-l1': "مين في عيلتي؟ | شرح إنجليزي أولى ابتدائي ترم 1 | الوحدة 3",
    'p1-t1-u3-l3': "الأرقام من 1 لـ 5 Numbers 1 to 5 | شرح إنجليزي أولى ابتدائي ترم 1 | الوحدة 3",
    'p1-t1-u4-l1': "من الراس للرجلين Head to Toe | شرح إنجليزي أولى ابتدائي ترم 1 | الوحدة 4",
    'p1-t1-u4-l3': "حواسّي الخمسة My Five Senses | شرح إنجليزي أولى ابتدائي ترم 1 | الوحدة 4",
    'p1-t1-u5-l1': "أهلاً في المزرعة | شرح إنجليزي أولى ابتدائي ترم 1 | الوحدة 5",
    'p1-t1-u5-l3': "الأرقام من 6 لـ 10 | شرح إنجليزي أولى ابتدائي ترم 1 | الوحدة 5",
    'p1-t1-u6-l1': "أهلاً في الغابة | شرح إنجليزي أولى ابتدائي ترم 1 | الوحدة 6",
    'p1-t1-u6-l3': "حيواناتي الأليفة My Pets | شرح إنجليزي أولى ابتدائي ترم 1 | الوحدة 6",
}


# The deployed p1 article pages carry a video block, a share row, a blog line and a
# VideoObject, none of which the shared page() template emits. They were produced by
# hand once and never had a generator, so this file now rebuilds exactly that shape
# from the watch data. A regenerated page must come out byte-identical to the live one.
import json as _json, subprocess as _sp, os as _os, urllib.parse as _up
_ROOT = _os.path.dirname(_os.path.dirname(_os.path.dirname(_os.path.abspath(__file__))))

def _watch_index():
    try:
        raw = _sp.run(
            ['node', '-e', 'import(%r).then(m=>console.log(JSON.stringify('
             'm.VIDEOS.filter(v=>v.subject==="english").map(v=>[v.id,v.uploadDate,v.durationSec||null]))))'
             % ('file://' + _os.path.join(_ROOT, 'scripts/watch-videos-data.mjs'))],
            capture_output=True, text=True, check=True, cwd=_ROOT).stdout
        return {wid: (up, dur) for wid, up, dur in _json.loads(raw)}
    except Exception:
        return {}

WATCH = _watch_index()

def iso_duration(sec):
    h, m, s = sec // 3600, (sec % 3600) // 60, sec % 60
    return 'PT' + (('%dH' % h) if h else '') + '%dM%dS' % (m, s)

AR_MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو',
             'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر']
AR_DIGITS = str.maketrans('0123456789', '٠١٢٣٤٥٦٧٨٩')

def arabic_date(iso):
    y, m, d = iso[:10].split('-')
    return '%s %s %s' % (str(int(d)).translate(AR_DIGITS), AR_MONTHS[int(m) - 1], str(int(y)).translate(AR_DIGITS))

def article_jsonld(slug, ttl, meta, url, pub):
    """The Article node the twelve Primary 1 pages were missing, so their date is in
    the structured data and on the page at the same time."""
    obj = {"@context": "https://schema.org", "@type": "Article", "headline": ttl, "description": meta,
           "inLanguage": "ar", "mainEntityOfPage": url, "datePublished": pub,
           "author": {"@type": "Organization", "name": "Jessica جيسيكا"},
           "publisher": {"@type": "Organization", "name": "Jessica جيسيكا", "url": "https://bishoynabilanis.github.io/jessica/"}}
    return '<script type="application/ld+json">' + _json.dumps(obj, ensure_ascii=False) + '</script>'

def video_jsonld(slug, ttl, meta):
    """The VideoObject the live p1 pages carry, from the lesson's own watch entry."""
    up, dur = WATCH.get(slug, (None, None))
    if not up or slug not in VID:
        return ''
    obj = {"@context": "https://schema.org", "@type": "VideoObject", "name": ttl, "description": meta,
           "thumbnailUrl": ["https://i.ytimg.com/vi/%s/maxresdefault.jpg" % VID[slug]],
           "uploadDate": up}
    if dur:
        obj["duration"] = iso_duration(dur)
    obj.update({"embedUrl": "https://www.youtube-nocookie.com/embed/" + VID[slug],
                "contentUrl": "https://www.youtube.com/watch?v=" + VID[slug],
                "inLanguage": "ar", "isFamilyFriendly": True})
    return '<script type="application/ld+json">' + _json.dumps(obj, ensure_ascii=False) + '</script>'

def video_block(slug, title_ar):
    """The player and its link row: YouTube always, the watch page when one is live."""
    if slug not in VID:
        return ''
    vid = VID[slug]
    has_watch = _os.path.exists(_os.path.join(_ROOT, 'public/watch', slug, 'index.html'))
    watch = (' · <a href="%swatch/%s/">صفحة المشاهدة</a>' % (SITE, slug)) if has_watch else ''
    return ('<div class="vid"><iframe src="https://www.youtube-nocookie.com/embed/%s" title="%s" loading="lazy" allowfullscreen></iframe></div>\n'
            '<p class="box"><a href="https://www.youtube.com/watch?v=%s">شاهد على يوتيوب</a>%s</p>' % (vid, esc(title_ar), vid, watch))

def share_row(ttl, url):
    wa = 'https://wa.me/?text=' + _up.quote(ttl + ' ' + url, safe='/')
    fb = 'https://www.facebook.com/sharer/sharer.php?u=' + _up.quote(url, safe='')
    return ('<p><button type="button" class="printbtn">اطبع المقال</button>'
            ' <a class="share" href="%s" target="_blank" rel="noopener">شارك على واتساب</a>'
            ' <a class="share share-fb" href="%s" target="_blank" rel="noopener">شارك على فيسبوك</a></p>' % (wa, fb))

import re as _re2
_re_share = _re2.compile(r'\n<a class="f" href="https://www\.facebook\.com/sharer/sharer\.php[^"]*">شارك على فيسبوك</a>')

# Three pages carry a hand-tuned head: a longer description written for search and an
# Article block. They are kept here verbatim so a regenerated page is byte-identical to
# the live one; a page absent from this map gets the standard description and no Article.
# These three pages carry seven hand-written sections each (text plus hidden answers)
# that this file does not contain. Regenerating them would delete that teaching
# material, so the publisher never writes them: their content is maintained by hand
# in public/articles/<slug>/index.html until it is moved into this file as data.
HAND_MAINTAINED = {'p1-t1-u1-l1', 'p1-t1-u1-l3', 'p1-t1-u2-l1'}

HEAD_OVERRIDE = {
    'p1-t1-u1-l1': {'meta': "درس التحية والتعارف للصف الأول الابتدائي الترم الأول: قول Hello وGoodbye واسأل What's your name؟ بخطوات سهلة وأمثلة وأسئلة تجرّب بيها نفسك.",
        'article': '{"@context": "https://schema.org", "@type": "Article", "headline": "التحية والتعارف Greetings | شرح إنجليزي أولى ابتدائي ترم 1 | الوحدة 1", "description": "درس التحية والتعارف للصف الأول الابتدائي الترم الأول: قول Hello وGoodbye واسأل What\'s your name؟ بخطوات سهلة وأمثلة وأسئلة تجرّب بيها نفسك.", "inLanguage": "ar", "mainEntityOfPage": "https://bishoynabilanis.github.io/jessica/articles/p1-t1-u1-l1/", "datePublished": "2026-12-06T20:00:00+04:00", "author": {"@type": "Organization", "name": "Jessica جيسيكا"}, "publisher": {"@type": "Organization", "name": "Jessica جيسيكا", "url": "https://bishoynabilanis.github.io/jessica/"}}',
        'crumbs': '{"@context": "https://schema.org", "@type": "BreadcrumbList", "itemListElement": [{"@type": "ListItem", "position": 1, "name": "الرئيسية", "item": "https://bishoynabilanis.github.io/jessica/"}, {"@type": "ListItem", "position": 2, "name": "المقالات", "item": "https://bishoynabilanis.github.io/jessica/articles/"}, {"@type": "ListItem", "position": 3, "name": "الصف الأول الابتدائي", "item": "https://bishoynabilanis.github.io/jessica/articles/primary-1/"}, {"@type": "ListItem", "position": 4, "name": "الوحدة 1 الدرس 1: التحية والتعارف", "item": "https://bishoynabilanis.github.io/jessica/articles/p1-t1-u1-l1/"}]}'},
    'p1-t1-u1-l3': {'meta': 'درس حواليّا في الفصل للصف الأول الابتدائي: اتعلم book وbag وpencil وchair وdesk وboard وتعليمات المعلمة بخطوات سهلة وأسئلة تجرّب بيها نفسك.',
        'article': '{"@context": "https://schema.org", "@type": "Article", "headline": "حواليّا في الفصل | شرح إنجليزي أولى ابتدائي ترم 1 | الوحدة 1", "description": "درس حواليّا في الفصل للصف الأول الابتدائي: اتعلم book وbag وpencil وchair وdesk وboard وتعليمات المعلمة بخطوات سهلة وأسئلة تجرّب بيها نفسك.", "inLanguage": "ar", "mainEntityOfPage": "https://bishoynabilanis.github.io/jessica/articles/p1-t1-u1-l3/", "datePublished": "2026-12-06T20:00:00+04:00", "author": {"@type": "Organization", "name": "Jessica جيسيكا"}, "publisher": {"@type": "Organization", "name": "Jessica جيسيكا", "url": "https://bishoynabilanis.github.io/jessica/"}}',
        'crumbs': '{"@context": "https://schema.org", "@type": "BreadcrumbList", "itemListElement": [{"@type": "ListItem", "position": 1, "name": "الرئيسية", "item": "https://bishoynabilanis.github.io/jessica/"}, {"@type": "ListItem", "position": 2, "name": "المقالات", "item": "https://bishoynabilanis.github.io/jessica/articles/"}, {"@type": "ListItem", "position": 3, "name": "الصف الأول الابتدائي", "item": "https://bishoynabilanis.github.io/jessica/articles/primary-1/"}, {"@type": "ListItem", "position": 4, "name": "الوحدة 1 الدرس 3: حواليّا في الفصل", "item": "https://bishoynabilanis.github.io/jessica/articles/p1-t1-u1-l3/"}]}'},
    'p1-t1-u2-l1': {'meta': 'درس في الجنينة للصف الأول الابتدائي: اتعلم bird وbutterfly وtree وflower وgrass وsky وقول The grass is green بخطوات سهلة وأسئلة تجرّب بيها نفسك.',
        'article': '{"@context": "https://schema.org", "@type": "Article", "headline": "في الجنينة In the Garden | شرح إنجليزي أولى ابتدائي ترم 1 | الوحدة 2", "description": "درس في الجنينة للصف الأول الابتدائي: اتعلم bird وbutterfly وtree وflower وgrass وsky وقول The grass is green بخطوات سهلة وأسئلة تجرّب بيها نفسك.", "inLanguage": "ar", "mainEntityOfPage": "https://bishoynabilanis.github.io/jessica/articles/p1-t1-u2-l1/", "datePublished": "2026-12-06T20:00:00+04:00", "author": {"@type": "Organization", "name": "Jessica جيسيكا"}, "publisher": {"@type": "Organization", "name": "Jessica جيسيكا", "url": "https://bishoynabilanis.github.io/jessica/"}}',
        'crumbs': '{"@context": "https://schema.org", "@type": "BreadcrumbList", "itemListElement": [{"@type": "ListItem", "position": 1, "name": "الرئيسية", "item": "https://bishoynabilanis.github.io/jessica/"}, {"@type": "ListItem", "position": 2, "name": "المقالات", "item": "https://bishoynabilanis.github.io/jessica/articles/"}, {"@type": "ListItem", "position": 3, "name": "الصف الأول الابتدائي", "item": "https://bishoynabilanis.github.io/jessica/articles/primary-1/"}, {"@type": "ListItem", "position": 4, "name": "الوحدة 2 الدرس 1: في الجنينة", "item": "https://bishoynabilanis.github.io/jessica/articles/p1-t1-u2-l1/"}]}'},
}

BLOG_LINE = '<p class="blog"><a href="https://jessica-edu-eg.blogspot.com/">المدونة: نفس الشرح مكتوب</a> · <a href="../../welcome/install/">ثبّت جيسيكا على جهازك</a></p>'

G='الصف الأول الابتدائي'
HUB='primary-1'
L=[]
def lesson(slug,u,n,ti_en,ti_ar,pages,summary,vocab,pats,dialog,dpage,acts,tips):
    L.append(dict(slug=slug,u=u,n=n,te=ti_en,ta=ti_ar,pages=pages,summary=summary,vocab=vocab,pats=pats,dialog=dialog,dpage=dpage,acts=acts,tips=tips))
lesson('p1-t1-u1-l1',1,1,'Greetings','التحية والتعارف','ص 8 إلى 11',
 'الدرس ده عن السلام والتعارف: نقول Hello لما نقابل حد، وGoodbye لما نمشي، ونسأل عن الاسم ونرد باسمنا.',
 [('Hello','أهلاً / مرحباً'),('Goodbye','مع السلامة'),('shake hands','نسلّم بإيدينا'),('friends','أصحاب'),('play','يلعب')],
 [('What\'s your name?','اسمك إيه؟'),('My name is Maya.','اسمي مايا.'),('Nice to meet you!','أنا مبسوط إني قابلتك.')],
 ['Maya: Hello!','Hana: Hello! What\'s your name?','Maya: My name is Maya.','Hana: I\'m Hana! Nice to meet you, Maya!'],'ص 8',
 ['تسمع الحوار وتتابعه.','تكتب بالقلم فوق الخطوط (Trace) في ص 10.','تسمع وتشاور على الصورة المناسبة: Hello أو Goodbye (ص 11).','تبص على الصورة والكلمة وتحط ✔ لو متطابقين و✘ لو لأ (ص 11).'],
 ['اتفرج على الحوار وردّد الجمل بصوت عالي مع الفيديو.','بدّل كلمة Maya باسمك إنت لما تقول My name is.','لما تقابل حد جرّب تقول Hello، ولما تمشي قول Goodbye.'])
lesson('p1-t1-u1-l3',1,3,'Around My Classroom','حواليّا في الفصل','ص 17 إلى 20',
 'الدرس ده بيعرّفك على حاجات الفصل بالإنجليزي، وكلمتين من تعليمات المدرس: stand up وsit down.',
 [('book','كتاب'),('bag','شنطة'),('pencil','قلم رصاص'),('chair','كرسي'),('desk','مكتب / درج'),('board','سبورة'),('teacher','مدرس'),('stand up','قف / قوم'),('sit down','اقعد')],
 [],[],'',
 ['تسمع المدرس وتردد الكلمات: book, bag, pencil, chair, desk, board (ص 17).','تسمع وتشاور وتردد (ص 18).','تلف دايرة حوالين الصور اللي ممكن تلاقيها في فصلك (ص 19).','تبص على الصورة والكلمة وتحط ✔ أو ✘ (ص 19).','تسمع وتكتب ✔ تحت الصورة المناسبة (ص 20).'],
 ['بص حواليك في الفصل أو في البيت وقول اسم أي حاجة بالإنجليزي من الكلمات اللي فوق.','اتعلّم الكلمتين stand up وsit down (من الكتاب ص 19) واعمل الحركة مع الفيديو.'])
lesson('p1-t1-u2-l1',2,1,'In the Garden','في الجنينة','ص 27 إلى 29',
 'الدرس ده عن اللي بنشوفه في الجنينة: عصفور وفراشة وشجرة وزهرة، وكمان ألوانها.',
 [('grass','حشيش / نجيلة'),('flower','زهرة'),('sky','سماء'),('tree','شجرة'),('bird','عصفور'),('butterfly','فراشة'),('sun','شمس')],
 [('I can see a bird.','أنا شايف عصفور.'),('What\'s this?','ده إيه؟'),('This is a butterfly.','دي فراشة.'),('The grass is green.','النجيلة خضرا.'),('The sky is blue.','السما زرقا.'),('The sun is yellow.','الشمس صفرا.'),('The flower is red.','الزهرة حمرا.')],
 [],'',
 ['تسمع المدرس وتشاور وتردد (ص 27).','تلف دايرة حوالين الصور اللي ممكن تلاقيها في الجنينة (ص 28).','تقرا الجملة وتبص على الصورة وتحط ✔ لو متطابقين و✘ لو لأ، زي The grass is green. (ص 29).','توصّل الصورة بالكلمة الصح: grass, flower, sky, tree, butterfly (ص 29).'],
 ['قول I can see ... وكمّل باسم حاجة من الجنينة.','قول لون الشيء زي الكتاب: The grass is green.'])
lesson('p1-t1-u2-l3',2,3,'Shapes and Colors','الأشكال والألوان','ص 35 إلى 37',
 'الدرس ده عن الأشكال (دايرة ومربع ومثلث ومستطيل) والألوان، وإزاي نسأل ونرد عليها.',
 [('square','مربع'),('circle','دايرة'),('triangle','مثلث'),('rectangle','مستطيل'),('yellow','أصفر'),('green','أخضر'),('blue','أزرق'),('red','أحمر')],
 [('What shape is this?','ده شكل إيه؟'),('This is a circle.','ده دايرة.'),('This is a square.','ده مربع.'),('What color is the square?','المربع لونه إيه؟'),('The square is blue.','المربع أزرق.'),('The triangle is yellow.','المثلث أصفر.'),('The triangle has 3 sides.','المثلث ليه 3 أضلاع.'),('The rectangle has 4 sides.','المستطيل ليه 4 أضلاع.')],
 [],'',
 ['تسمع تعليمات المدرس وتلف دايرة حوالين كل الحاجات الصفرا والخضرا والزرقا والحمرا (ص 35).','تسمع وتشاور وتردد أسماء الأشكال (ص 36).','تسمع وتشاور وتحط ✔ تحت الصورة المناسبة: circle, square, triangle, rectangle (ص 37).','تحط ✔ لو الكلمة مطابقة للصورة (ص 37).'],
 ['اسأل نفسك What shape is this? لما تشوف شكل، وجاوب بالجملة من الكتاب.','لما تشوف حاجة ملونة قول The ... is ... وحط الاسم واللون.'])
lesson('p1-t1-u3-l1',3,1,'Who\'s in My Family?','مين في عيلتي؟','ص 44 إلى 46',
 'الدرس ده عن أفراد العيلة: أب وأم وأخ وأخت وجد وجدة، وإزاي نسأل Who\'s this? ونرد This is my ...',
 [('father','أب'),('mother','أم'),('brother','أخ'),('sister','أخت'),('grandfather','جد'),('grandmother','جدة'),('parents','الوالدين')],
 [('Who\'s this?','ده مين؟'),('This is my father.','ده أبويا.'),('I have 2 brothers.','عندي أخين.'),('I have 2 sisters.','عندي أختين.')],
 [],'',
 ['تسمع وتردد أسماء أفراد العيلة (ص 44).','تسمع وتشاور وتكتب ✔ جنب الصورة المناسبة (ص 45).','تسمع وتبص على الصورة وتختار الكلمة الصح في Who\'s this? This is my... (ص 45).','توصّل الصورة بالكلمة، وتكمّل I have ... بـ brothers أو sisters (ص 46).'],
 ['قول This is my ... لكل صورة في ألبوم العيلة.','قول I have ... وعدّ إخواتك.'])
lesson('p1-t1-u3-l3',3,3,'Numbers from 1 to 5','الأرقام من 1 لـ 5','ص 52 إلى 55',
 'الدرس ده عن العدّ من 1 لـ 5، وإزاي نسأل How many ...? ونرد بـ There is أو There are.',
 [('1, 2, 3, 4, 5','من واحد لخمسة')],
 [('How many books do you have?','عندك كام كتاب؟'),('There are 3 books.','فيه 3 كتب.'),('There are 4 flowers!','فيه 4 زهور!'),('There is 1 sun.','فيه شمس واحدة.'),('There is 1 butterfly.','فيه فراشة واحدة.'),('I have 2 sisters.','عندي أختين.'),('I see 5 birds.','أنا شايف 5 عصافير.')],
 [],'',
 ['تسمع الحوار (ص 52) وبعدين تسمع المدرس وتشاور وتعدّ (ص 53).','تعدّ الحاجات وتلف دايرة حوالين الرقم الصح، وتوصّله بالصورة (ص 54).','تعدّ الأقلام والشنط والنجوم وتختار الرقم الصح (ص 55).','تكتب الأرقام من 1 لـ 5 بالقلم فوق الخطوط (ص 55).'],
 ['فرّق بين There is للواحد وThere are لأكتر من واحد، زي الكتاب بالظبط.','عدّ أي حاجة حواليك من 1 لـ 5 بصوت عالي.'])
lesson('p1-t1-u4-l1',4,1,'Head to Toe','من الراس للرجلين','ص 66 إلى 69',
 'الدرس ده عن أجزاء الجسم، وإزاي نقول عندنا كام حاجة منها: I have 2 eyes.',
 [('head','راس'),('eye','عين'),('ear','ودن'),('nose','مناخير'),('mouth','بُق'),('tongue','لسان'),('arms','دراعين'),('hand','إيد'),('legs','رجلين'),('foot / feet','قدم / قدمين'),('toes','صوابع الرجل')],
 [('I have 2 eyes.','عندي عينين.'),('I have 1 nose.','عندي مناخير واحدة.'),('I have 2 legs.','عندي رجلين.'),('I have 1 mouth.','عندي بُق واحد.'),('I have 2 feet.','عندي قدمين.'),('I have 5 toes.','عندي 5 صوابع في الرجل.')],
 [],'',
 ['تسمع وتردد أسماء أجزاء الجسم (ص 66).','تسمع وتشاور وتلف دايرة حوالين الجملة الصح (ص 67).','تسمع وتعدّ وتختار الرقم الصح: I have (1 - 2) arms. (ص 67).','تسمع وتبص وتوصّل: eyes, ears, tongue, hand (ص 68).','ترسم الأجزاء الناقصة من الوش (ص 69).'],
 ['شاور على جزء من جسمك وقول I have ... مع الرقم.','فكّر: عندك كام عين وكام ودن؟ وكام صبع في الرجل؟'])
lesson('p1-t1-u4-l3',4,3,'My 5 Senses','حواسّي الخمسة','ص 75 إلى 78',
 'الدرس ده عن الحواس الخمسة: نشوف بعينينا ونسمع بودانا ونشمّ بمناخيرنا ونلمس بإيدينا ونتذوّق بلسانا.',
 [('see','يشوف'),('hear','يسمع'),('smell','يشمّ'),('touch','يلمس'),('taste','يتذوق')],
 [('I can see with my eyes.','أنا أقدر أشوف بعينيّا.'),('I can hear with my ears.','أنا أقدر أسمع بودني.'),('I can smell with my nose.','أنا أقدر أشمّ بمناخيري.'),('I can touch with my hands.','أنا أقدر ألمس بإيديا.')],
 ['Aly: Hi, Omar!','Omar: Hi, Aly. Let\'s talk about our senses.','...','Omar: I can see the teacher and the desk.'],'ص 75',
 ['تسمع الحوار عن الحواس (ص 75).','تسمع وتشاور وتردد (ص 76).','تسمع وتبص على الصورة وتلف دايرة حوالين الكلمة الصح، زي I can ... with my eyes. (ص 77).','تسمع وتوصّل الجملة بالصورة (ص 77).','تبص على الصورة وتلف دايرة حوالين الحاسة اللي بتستخدمها (ص 78).'],
 ['شاور على العضو وقول الجملة: I can ... with my ...','فكّر في حاجة تشوفها وحاجة تسمعها وقول عنها بالجملة من الكتاب.'])
lesson('p1-t1-u5-l1',5,1,'Welcome to the Farm','أهلاً في المزرعة','ص 85 إلى 88',
 'الدرس ده عن حيوانات المزرعة، وعن الكلمتين big وsmall.',
 [('cow','بقرة'),('duck','بطة'),('horse','حصان'),('chicken','فرخة'),('big','كبير'),('small','صغير')],
 [('Look at the cow!','بُص على البقرة!'),('The cow is big.','البقرة كبيرة.'),('The duck is small.','البطة صغيرة.'),('The horse is big.','الحصان كبير.'),('The chicken is small.','الفرخة صغيرة.')],
 ['Noor: Look at the cow!','Ziad: Wow! The cow is big!','Noor: And look at the duck!','Ziad: The duck is small.'],'ص 85',
 ['تسمع الحوار (ص 85) وتردد أسماء الحيوانات (ص 86).','تلف دايرة حوالين الحيوانات اللي بتعيش في المزرعة (ص 87).','تختار الصورة اللي بتطابق الجملة، زي The cow is big. (ص 87).','تحط ✔ لو الكلمة مطابقة للصورة و✘ لو لأ، وتلف دايرة حوالين الحاجات الكبيرة (ص 88).'],
 ['قول The ... is big. أو The ... is small. لكل حيوان.','ردّد الحوار مع صاحبك: واحد يقول Look at ... والتاني يرد.'])
lesson('p1-t1-u5-l3',5,3,'Numbers from 6 to 10','الأرقام من 6 لـ 10','ص 94 إلى 97',
 'الدرس ده عن العدّ من 6 لـ 10 وإزاي نسأل How many ...? ونرد I can see ...',
 [('6, 7, 8, 9, 10','من ستة لعشرة')],
 [('How many horses can you see?','تشوف كام حصان؟'),('I can see 7 horses!','أنا شايف 7 حصنة!'),('There are 9 ducks!','فيه 9 بطات!'),('I can see 6 ducks.','أنا شايف 6 بطات.'),('I can see 10 stars.','أنا شايف 10 نجوم.')],
 ['Sara: Hi, Tamer!','Tamer: Hi, Sara!','Sara: How many horses can you see?','Tamer: I can see 7 horses!'],'ص 94',
 ['تسمع الحوار (ص 94).','تسمع وتعدّ وتردد الأرقام من 6 لـ 10 وتلوّن العدد المطلوب وتكتب الرقم (ص 95).','تسمع وتعدّ وتختار الصورة الصح وتحط ✔ أو ✘ (ص 96).','تعدّ الحاجات وتوصّلها بالرقم، وتكتب عدد الفاكهة في المربع (ص 97).'],
 ['عدّ حاجة حواليك من 6 لـ 10 وقول I can see ...','ردّد الحوار مع صاحبك وغيّر الرقم.'])
lesson('p1-t1-u6-l1',6,1,'Welcome to the Jungle','أهلاً في الغابة','ص 104 إلى 107',
 'الدرس ده عن حيوانات الغابة: أسد وفيل وزرافة ونمر وقرد وتعبان، وعن إزاي نسأل ونرد عنها.',
 [('lion','أسد'),('elephant','فيل'),('giraffe','زرافة'),('tiger','نمر'),('monkey','قرد'),('snake','تعبان')],
 [('What\'s this?','ده إيه؟'),('It\'s a lion!','ده أسد!'),('How many lions can you see?','تشوف كام أسد؟'),('I can see 2 lions!','أنا شايف أسدين!'),('How many legs does a tiger have?','النمر عنده كام رجل؟'),('A tiger has 4 legs.','النمر عنده 4 رجلين.'),('Where is the monkey?','القرد فين؟'),('The monkey is in the tree!','القرد في الشجرة!')],
 [],'',
 ['تسمع الحوار (ص 104).','تلف دايرة حوالين الحيوانات اللي بتعيش في الغابة (ص 106).','تلف دايرة حوالين صور الحيوانات اللي ليها 4 رجلين (ص 107).'],
 ['اسأل What\'s this? وجاوب It\'s a ... لكل حيوان.','عدّ الحيوانات في الصورة وقول I can see ...'])
lesson('p1-t1-u6-l3',6,3,'My Pets','حيواناتي الأليفة','ص 113 إلى 116',
 'الدرس ده عن الحيوانات الأليفة، وعن الكلمات اللي بتقول مكان الحاجة: on وin وunder.',
 [('dog','كلب'),('cat','قطة'),('turtle','سلحفاة'),('bird','عصفور'),('on','فوق (على)'),('in','جوه'),('under','تحت')],
 [('Where is the dog?','الكلب فين؟'),('The dog is on the couch.','الكلب على الكنبة.'),('The cat is under the chair.','القطة تحت الكرسي.'),('The bird is in the cage.','العصفور في القفص.'),('The turtle is under the table!','السلحفاة تحت الترابيزة!')],
 ['Hana: Where is the dog?','Ali: The dog is on the couch.','Hana: What about the bird?','Ali: The bird is in the cage.'],'ص 113',
 ['تسمع الحوار (ص 113).','تسمع وتشاور وتردد (ص 114).','تسمع وتشاور وتحط ✔ على الصورة المناسبة، وتحط ✔ أو ✘ بين الكلمة والصورة (ص 115).','توصّل الصور بالكلمات الصح، وتلف دايرة حوالين صور الحيوانات الأليفة (ص 116).'],
 ['اسأل Where is ...? وجاوب بـ on أو in أو under زي الجمل اللي فوق.','ردّد الحوار مع صاحبك.'])

def lesson_nav(d):
    if d['n'] not in (1, 3):
        return ''
    other = 3 if d['n'] == 1 else 1
    sibling = next((x for x in L if x['u'] == d['u'] and x['n'] == other), None)
    if not sibling:
        return ''
    rel, direction = ('next', 'التالي') if other == 3 else ('prev', 'السابق')
    label = f'المقال المتاح {direction}: الدرس {other}، {sibling["ta"]}'
    return (f'<nav class="lessons" aria-label="التنقل بين الدروس">'
            f'<a rel="{rel}" href="../{escq(sibling["slug"])}/">{esc(label)}</a></nav>')

def make(d):
    slug=d['slug']; url=BASE+slug+'/'
    h1 = d['ta']  # the heading the reader sees is the lesson name; the title carries the rest
    b=f'<p class="box"><b>الخلاصة:</b> {d["summary"]} الدرس في كتاب الوزارة {d["pages"]}.</p>'
    b+='<h2>1) الكلمات الجديدة (من الكتاب)</h2>'+tbl([[a,r] for a,r in d['vocab']],['الكلمة','المعنى'])
    if slug == 'p1-t1-u3-l3':
        b += '''<figure style="margin:1rem 0;text-align:center">
  <img src="./1-numbers-one-to-five-counting-chart.webp" width="960" height="420"
       style="max-width:100%;height:auto" loading="lazy" decoding="async"
       alt="الأرقام من ١ إلى ٥ بالإنجليزي: one, two, three, four, five. تحت كل رقم نفس العدد من النقط البرتقالية.">
  <figcaption>عدّ النقط في كل خانة واقرا الرقم بالإنجليزي.</figcaption>
</figure>'''
    if d['pats']:
        b+='<h2>2) الجمل اللي في الدرس</h2>'+tbl([[a,r] for a,r in d['pats']],['الجملة','معناها'])
    if d['dialog']:
        b+=f'<h2>3) من الحوار ({d["dpage"]})</h2>'+''.join(en(x) for x in d['dialog'])
    b+='<h2>تمارين الكتاب في الدرس ده</h2><ul>'+''.join(f'<li>{x}</li>' for x in d['acts'])+'</ul><p>حلّ التمارين بنفسك في الكتاب، وراجع إجاباتك مع مدرسك.</p>'
    b+='<h2>إزاي تذاكر الدرس</h2><ul>'+''.join(f'<li>{x}</li>' for x in d['tips'])+'</ul>'
    b+=lesson_nav(d)+'\n'
    b+='<p class="term-review"><a href="../review-t1-primary-1/">مراجعة إنجليزي الصف الأول الابتدائي للترم الأول</a></p>\n'
    b+=f'<p class="page">المصدر: {SRC1}، {d["pages"]}.</p>'
    ttl = YT_TITLE.get(slug) or f"{d['te']} {d['ta']} | {G} | الترم الأول | الوحدة {d['u']} الدرس {d['n']}"
    meta=(HEAD_OVERRIDE.get(slug, {}).get('meta')
          or f"شرح درس {d['te']} ({d['ta']}) للصف الأول الابتدائي بالعربي: الكلمات والجمل وتمارين الكتاب. المصدر: كتاب وزارة التربية والتعليم، {d['pages']}.")
    html = page(slug,ttl,h1,meta,f'{G} · الترم الأول · الوحدة {d["u"]} · الدرس {d["n"]}',b,url,
                navigation=f' · <a href="../{HUB}/">{G}</a> · <a href="../">كل المقالات</a>')
    # The live shape: VideoObject in the head, the player and its link row where the
    # plain template had a bare link, a share row beside the print button, and the
    # blog line above the print script.
    ov = HEAD_OVERRIDE.get(slug, {})
    head_extra = ''
    # These twelve pages are patched from a committed template, so they carry no CSS of
    # their own to edit: the touch-target rule for the term-review line goes in with the
    # head extras (idea 339 review).
    head_extra += '<style>.term-review a,a.term-review,.grade-playlist a,a.grade-playlist{display:inline-flex;align-items:center;min-height:44px;padding:11px 8px}</style>'
    if ov.get('article'):
        head_extra += '<script type="application/ld+json">' + ov['article'] + '</script>'
    head_extra += video_jsonld(slug, ttl, meta)
    if ov.get('crumbs'):
        head_extra += '<script type="application/ld+json">' + ov['crumbs'] + '</script>'
    # The page now says its date to the reader, not only to a crawler. Three of these
    # pages already carried datePublished; the other nine carried no Article node at
    # all, so the node and the visible line are added together from the same value.
    pub = _json.loads(ov['article']).get('datePublished') if ov.get('article') else WATCH.get(slug, (None, None))[0]
    if pub:
        pub_iso = pub[:10]
        # The page's Open Graph block now carries the same date its JSON-LD declares
        # (idea 253). These twelve pages have no dateModified, so no modified_time.
        head_extra += '<meta property="article:published_time" content="%s">' % esc(pub)
        if not ov.get('article'):
            head_extra += article_jsonld(slug, ttl, meta, url, pub)
        html = html.replace('</h1>', '</h1>\n<p class="pub">نُشر في <time datetime="%s">%s</time></p>' % (pub_iso, arabic_date(pub_iso)), 1)
    html = html.replace('</style>', '</style>' + head_extra, 1)
    html = html.replace('<p><button type="button" class="printbtn">اطبع المقال</button></p>',
                        share_row(h1, url), 1)
    html = html.replace(vlink(slug), video_block(slug, d['ta']), 1)
    # The live pages' call to action ends at the WhatsApp share; the newer template
    # adds a Facebook sharer anchor that no p1 page ever carried.
    html = _re_share.sub('', html, 1)
    html = html.replace('\n<script>(function(){var b=document.querySelector(".printbtn")',
                        '\n' + BLOG_LINE + '\n<script>(function(){var b=document.querySelector(".printbtn")', 1)
    return html
if __name__ == '__main__':
    # With an output directory this is the publisher: each page lands where the site
    # serves it, public/articles/<slug>/index.html. Without one it still writes flat
    # files into the current directory, which is how the pages used to be previewed.
    import sys as _sys, os as _os2
    out = _sys.argv[1] if len(_sys.argv) > 1 else None
    for d in L:
        if d['slug'] in HAND_MAINTAINED:
            print('skip (hand-maintained):', d['slug'])
            continue
        page_html = make(d) + '\n'
        if out:
            dest = _os2.path.join(out, d['slug'])
            _os2.makedirs(dest, exist_ok=True)
            open(_os2.path.join(dest, 'index.html'), 'w', encoding='utf-8').write(page_html)
        else:
            open(d['slug'] + '.html', 'w', encoding='utf-8').write(page_html)
    print(len(L), 'pages' + (' into ' + out if out else ''))
