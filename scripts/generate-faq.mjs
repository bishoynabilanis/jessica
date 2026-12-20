// The parents' FAQ page: /welcome/faq/
//
// The questions here are the ones a parent types into a search box ("إزاي
// أساعد ابني في الإنجليزي", "فين شرح المنهج الجديد", "هل المحتوى مجاني", "هل
// فيه إعلانات") rather than the in-app help list, which is written for whoever
// is already using the app. Every answer is a product fact that already exists
// on the site or in the app's own help screen — free, no account, no ads, no
// tracking beyond an anonymous open counter the user can switch off, books from
// the Ministry — and each one points at the page that answers it in full.
//
// The page follows the site's own schema convention: the topic pages already
// emit FAQPage with one Question per entry, so this page does the same.
import fs from 'node:fs'
import path from 'node:path'

const BASE = 'https://bishoynabilanis.github.io/jessica'
const OUT = 'public/welcome/faq'
const UP = '../'
const CANONICAL = `${BASE}/welcome/faq/`

const TITLE = 'أسئلة الأهل الشائعة | Jessica'
const DESC =
  'أسئلة أولياء الأمور عن جيسيكا: هل المحتوى مجاني، هل فيه إعلانات أو تتبع، فين شرح المنهج الجديد، إزاي أساعد ابني في الإنجليزي، وكل حاجة على جهازك ولا لأ.'

// a = the answer as plain text (this is what goes into the FAQPage schema and
// what a search result shows), links = the pages that answer it in full.
const GROUPS = [
  {
    title: 'قبل ما تبدأ',
    items: [
      {
        q: 'ابني في صف معيّن — أبدأ إزاي؟',
        a: 'حمّل التطبيق، اختار صفك، نزّل كتاب الوزارة واستورده. الفهرسة بتحصل على جهازك مرة واحدة، وبعدها كل حاجة جاهزة. مفيش حساب ولا تسجيل.',
        links: [{ href: `${UP}grades/`, label: 'كتب الوزارة لكل الصفوف' }],
      },
      {
        q: 'التطبيق محتاج إنترنت؟',
        a: 'أول تحميل واستيراد كتاب محتاج نت. بعد كده القراءة والبطاقات والامتحانات المحفوظة شغالة أوفلاين، وميزات الذكاء الاصطناعي بس هي اللي محتاجة اتصال.',
      },
      {
        q: 'إزاي أثبّت التطبيق على الموبايل؟',
        a: 'أندرويد في Chrome: من قائمة ⋮ اختار «تثبيت التطبيق». آيفون في Safari: زر المشاركة ثم «إضافة إلى الشاشة الرئيسية». بعد كده بيفتح زي أي تطبيق من غير متصفح.',
        links: [{ href: `${UP}install/`, label: 'خطوات التثبيت بالتفصيل' }],
      },
    ],
  },
  {
    title: 'المذاكرة والمنهج',
    items: [
      {
        q: 'إزاي أساعد ابني في الإنجليزي وهو مش فاهم الدرس؟',
        a: 'ابدأ بالشرح المكتوب للدرس نفسه، وبعدين الفيديو بتاعه. كل درس في مكتبة الفيديوهات ليه صفحة فيها فيديو الشرح وشرح مكتوب جنبه، مقسّمين بالصف والوحدة ورقم الدرس، فتقدر توصل لدرس ابنك بالظبط.',
        links: [
          { href: `${UP}../watch/`, label: 'مكتبة فيديوهات الدروس' },
          { href: `${UP}../articles/`, label: 'الشروح المكتوبة' },
        ],
      },
      {
        q: 'فين شرح المنهج الجديد؟',
        a: 'المنهج نفسه هو كتب الوزارة الرسمية اللي جوه التطبيق، من أولى ابتدائي لتالتة إعدادي. وشرح الدروس بالفيديو موجود على الموقع مقسّم بنفس ترتيب الكتاب: صف، وحدة، درس.',
        links: [{ href: `${UP}../watch/`, label: 'شوف الدروس بالترتيب' }],
      },
      {
        q: 'ابني بيغلط في نفس السؤال كل مرة — أعمل إيه؟',
        a: 'خلّيه يحل في بنك الأسئلة المتولّد من نفس كتابه، والأسئلة اللي بيغلط فيها بتتجمع في دفتر الأخطاء وترجعله تاني لحد ما تثبت. الغلط المتكرر بيتحل بالتكرار القصير مش بجلسة طويلة.',
        links: [{ href: `${UP}bank/`, label: 'بنك الأسئلة ودفتر الأخطاء' }],
      },
      {
        q: 'المحتوى من كتب الوزارة ولا من مصدر تاني؟',
        a: 'الكتب هي كتب الوزارة الرسمية من سيرفر الوزارة، والأسئلة بتتولّد من نفس الكتاب. والتطبيق بيشجّع الطالب يرجع للكتاب الرسمي في أي حاجة مش واضحة.',
        links: [{ href: `${UP}grades/`, label: 'الكتب الرسمية' }],
      },
    ],
  },
  {
    title: 'الفلوس والخصوصية',
    items: [
      {
        q: 'هل المحتوى مجاني فعلًا؟',
        a: 'أيوه، مجاني بالكامل: مفيش اشتراك ومفيش نسخة مدفوعة ومفيش قفل لأي ميزة. ميزات الذكاء الاصطناعي محتاجة مفتاح Gemini من Google، والمفتاح ده مجاني كمان.',
        links: [{ href: `${UP}guides/free-gemini-key/`, label: 'إزاي تجيب مفتاح Gemini المجاني' }],
      },
      {
        q: 'هل فيه إعلانات أو تتبع؟',
        a: 'مفيش إعلانات، ومفيش اشتراك، ومفيش بيع بيانات. الحاجة الوحيدة اللي بتتعدّ هي عداد: التطبيق بيبعت زيادة واحد كل مرة حد يفتح التطبيق، من غير اسم ولا حساب. وفيه كمان بلاغ خطأ بيتبعت لو التطبيق وقع: بيتبعت جزء من رسالة الخطأ وتفاصيل تقنية عن مسار الخطأ، ومعاهم سياق التطبيق (الصفحة واللغة والصف والمزوّد ونوع الجهاز). الاتنين شغّالين افتراضيًا وتقدر تقفلهم من الإعدادات.',
      },
      {
        q: 'بيانات ابني بتطلع من الجهاز؟',
        a: 'مفيش حساب ومفيش سيرفر لجيسيكا. اللي متخزّن على جهازك: كتبك ومفتاحك وتقدمك. واللي بيتبعت وقت الاستخدام محدود، ومنه: مزوّد الذكاء الاصطناعي اللي تختاره في الإعدادات، وبيتبعتله نص السؤال من الكتاب أو اللي بتكتبه، وصورة الواجب لو استخدمت الحل بالكاميرا؛ وتنزيل ملفات كتب الوزارة؛ وتنزيل بيانات لغة لميزة قراءة الصور أول مرة تستخدمها؛ والعداد؛ وبلاغات الأخطاء — والاتنين الأخيرين شغّالين افتراضيًا وتقفلهم من الإعدادات.',
      },
      {
        q: 'ينفع أكتر من طفل على نفس الجهاز؟',
        a: 'أيوه. لكل طفل ملف لوحده فيه تقدمه وسلسلته وأوراقه، وبتنقل بينهم في ثانية، والكتب والإعدادات مشتركة على نفس الجهاز.',
      },
    ],
  },
]

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

function jsonld() {
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'FAQPage',
        mainEntity: GROUPS.flatMap((g) =>
          g.items.map((it) => ({
            '@type': 'Question',
            name: it.q,
            acceptedAnswer: { '@type': 'Answer', text: it.a },
          })),
        ),
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Jessica', item: `${BASE}/welcome/` },
          { '@type': 'ListItem', position: 2, name: 'أسئلة الأهل' },
        ],
      },
    ],
  }
}

function body() {
  const groups = GROUPS.map((g) => {
    const items = g.items
      .map(
        (it) => `        <details>
          <summary>${esc(it.q)}</summary>
          <p>${esc(it.a)}</p>
${(it.links ?? []).map((l) => `          <p class="more"><a href="${l.href}">${esc(l.label)} ←</a></p>`).join('\n')}
        </details>`,
      )
      .join('\n')
    return `      <h2 class="faq-group">${esc(g.title)}</h2>
      <div class="faq">
${items}
      </div>`
  }).join('\n')

  const count = GROUPS.reduce((n, g) => n + g.items.length, 0)
  return `
<section class="hero" style="grid-template-columns:1fr;padding-bottom:10px">
  <div>
    <span class="eyebrow">لولي الأمر · ${count} سؤال · إجابات قصيرة</span>
    <h1>أسئلة الأهل الشائعة</h1>
    <p class="lead">الأسئلة اللي بتتسأل فعلًا قبل ما الطفل يبدأ: فلوس، إعلانات، خصوصية، وفين يلاقي شرح الدرس اللي في المنهج. كل إجابة هنا قصيرة ومطابقة للي التطبيق بيعمله بالفعل.</p>
    <div class="hero-actions"><a class="btn" href="${UP}../">افتح التطبيق مجانًا ←</a><a class="btn ghost" href="${UP}grades/">كتب الوزارة</a></div>
  </div>
</section>

<section>
${groups}
</section>

<section class="cta">
  <h2>سؤالك مش موجود؟</h2>
  <p>اسأل في جروب الأهل على فيسبوك، أو ابعت لنا على يوتيوب — وبنضيف السؤال هنا لما يتكرر.</p>
  <a class="btn" href="https://www.facebook.com/groups/1892261725467926" target="_blank" rel="noreferrer noopener">جروب الأهل ←</a>
</section>
`
}

function page() {
  return `<!doctype html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${TITLE}</title>
<meta name="description" content="${DESC}">
<meta name="robots" content="index,follow,max-image-preview:large">
<link rel="canonical" href="${CANONICAL}">
<link rel="alternate" hreflang="ar" href="${CANONICAL}">
<link rel="alternate" hreflang="x-default" href="${CANONICAL}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Jessica">
<meta property="og:locale" content="ar_EG">
<meta property="og:url" content="${CANONICAL}">
<meta property="og:title" content="${TITLE}">
<meta property="og:description" content="${DESC}">
<meta property="og:image" content="${BASE}/og.jpg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${TITLE}">
<meta name="twitter:description" content="${DESC}">
<meta name="twitter:image" content="${BASE}/og.jpg">
<link rel="icon" href="${UP}../icons/icon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="${UP}../icons/icon-192.png">
<link rel="stylesheet" href="${UP}style.css">
<style>
.faq-group{margin:30px 0 10px;font-size:20px}
.faq-group:first-of-type{margin-top:10px}
.faq .more{margin-top:8px;font-size:13px}
.faq .more a{font-weight:800}
</style>
<script type="application/ld+json">
${JSON.stringify(jsonld())}
</script>
</head>
<body>
<div class="bg-glow"></div>
<header><div class="wrap nav"><a class="brand" href="${UP}"><span class="mark">J</span><span>jessica<i>.</i></span></a><a class="btn sm" href="${UP}../">افتح التطبيق</a></div></header>
<main><div class="wrap">${body()}
</div></main>
<footer><div class="wrap foot"><span>© Jessica — صُنع في مصر 🇪🇬</span><span><a href="${UP}">الرئيسية</a> · <a href="${UP}sitemap/">خريطة الموقع</a> · <a href="${UP}grades/">كتب الوزارة</a> · <a href="${UP}guides/">أدلة المذاكرة</a> · <a href="${UP}install/">التثبيت</a> · <a href="${UP}../">التطبيق</a></span></div></footer>
</body>
</html>
`
}

fs.mkdirSync(path.join(OUT), { recursive: true })
fs.writeFileSync(path.join(OUT, 'index.html'), page())

const count = GROUPS.reduce((n, g) => n + g.items.length, 0)
console.log(`generate-faq: ${count} question(s) in ${GROUPS.length} group(s) -> ${OUT}/index.html`)
