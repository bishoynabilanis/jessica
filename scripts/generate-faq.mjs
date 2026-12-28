// The parents' FAQ pages: /welcome/faq/ (Arabic) and /welcome/en/faq/ (English).
//
// The questions here are the ones a parent types into a search box rather than
// the in-app help list, which is written for whoever is already using the app.
// Every answer is a product fact that already exists on the site or in the
// app's own help screen. Both locales are generated from the same data so the
// two pages cannot drift: every item carries a stable id, and
// scripts/test-faq-parity.mjs fails if an id, a question or an answer is
// missing from either page.
//
// The page follows the site's own schema convention: the topic pages already
// emit FAQPage with one Question per entry, so these pages do the same.
import fs from 'node:fs'
import path from 'node:path'

const BASE = 'https://bishoynabilanis.github.io/jessica'
const UP = '../'

const GROUPS = [
  {
    title: 'قبل ما تبدأ',
    items: [
      {
        id: 'start-grade',
        q: 'ابني في صف معيّن — أبدأ إزاي؟',
        a: 'حمّل التطبيق، اختار صفك، نزّل كتاب الوزارة واستورده. الفهرسة بتحصل على جهازك مرة واحدة، وبعدها كل حاجة جاهزة. مفيش حساب ولا تسجيل.',
        links: [{ href: `${UP}grades/`, label: 'كتب الوزارة لكل الصفوف' }],
      },
      {
        id: 'needs-internet',
        q: 'التطبيق محتاج إنترنت؟',
        a: 'تنزيل كتاب الوزارة محتاج نت، أما استيراد ملف PDF موجود على جهازك فمش محتاج نت. بعد كده القراءة والبطاقات والامتحانات المحفوظة شغالة أوفلاين. أدوات الذكاء الاصطناعي اللي على الجهاز محتاجة تنزيل مرة واحدة على الأجهزة المتوافقة، واللي بتتصل بمزوّد أونلاين محتاجة نت كل مرة.',
      },
      {
        id: 'install',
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
        id: 'english-help',
        q: 'إزاي أساعد ابني في الإنجليزي وهو مش فاهم الدرس؟',
        a: 'ابدأ بالشرح المكتوب للدرس نفسه، وبعدين الفيديو بتاعه. كل درس في مكتبة الفيديوهات ليه صفحة فيها فيديو الشرح وشرح مكتوب جنبه، مقسّمين بالصف والوحدة ورقم الدرس، فتقدر توصل لدرس ابنك بالظبط.',
        links: [
          { href: `${UP}../watch/`, label: 'مكتبة فيديوهات الدروس' },
          { href: `${UP}../articles/`, label: 'الشروح المكتوبة' },
        ],
      },
      {
        id: 'new-curriculum',
        q: 'فين شرح المنهج الجديد؟',
        a: 'المنهج نفسه هو كتب الوزارة الرسمية اللي جوه التطبيق، من أولى ابتدائي لتالتة إعدادي. وشرح الدروس بالفيديو موجود على الموقع مقسّم بنفس ترتيب الكتاب: صف، وحدة، درس.',
        links: [{ href: `${UP}../watch/`, label: 'شوف الدروس بالترتيب' }],
      },
      {
        id: 'repeated-mistakes',
        q: 'ابني بيغلط في نفس السؤال كل مرة — أعمل إيه؟',
        a: 'خلّيه يحل في بنك الأسئلة المتولّد من نفس كتابه، والأسئلة اللي بيغلط فيها بتتجمع في دفتر الأخطاء وترجعله تاني لحد ما تثبت. الغلط المتكرر بيتحل بالتكرار القصير مش بجلسة طويلة.',
        links: [{ href: `${UP}bank/`, label: 'بنك الأسئلة ودفتر الأخطاء' }],
      },
      {
        id: 'content-source',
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
        id: 'free',
        q: 'هل المحتوى مجاني فعلًا؟',
        a: 'أيوه، مجاني بالكامل: مفيش اشتراك ومفيش نسخة مدفوعة ومفيش قفل لأي ميزة. القراءة والمذاكرة والامتحانات مش محتاجة أي مفتاح. وميزات الذكاء الاصطناعي اختيارية: على الأجهزة المتوافقة ممكن تشتغل بموديل على الجهاز نفسه، والذكاء الاصطناعي المتصل بيستخدم المزوّد اللي انت مختاره في الإعدادات.',
        links: [{ href: `${UP}guides/free-gemini-key/`, label: 'إزاي تجيب مفتاح Gemini المجاني' }],
      },
      {
        id: 'ads-tracking',
        q: 'هل فيه إعلانات أو تتبع؟',
        a: 'مفيش إعلانات، ومفيش اشتراك، ومفيش بيع بيانات. فيه عدّاد استخدام مجهول، شغّال افتراضيًا وتقدر تقفله من الإعدادات. وفيه كمان Google Analytics بيقيس: فتح الصفحات والدروس، ونوع الجهاز، والمنطقة التقريبية، ومصدر الزيارة، والتفاعل والتمرير جوّه الصفحة. مفيش كوكيز ومفيش معرّف ثابت على الجهاز، ومفيش اسم ولا حساب ولا أي نص بيتكتب، والإعلانات وتتبع الأشخاص مقفولين. البيانات بتتحفظ 14 شهر. مزوّد العدّاد وGoogle Analytics بيشوفوا عنوان IP بتاع الاتصال زي أي طلب على الإنترنت، وجيسيكا مش بتخزّنه. ولما تقفل العدّاد، Google Analytics مبتحمّلش أصلًا. النسخة الحالية من التطبيق مبتبعتش بلاغات أخطاء خالص؛ النسخ الأقدم ممكن تبقى لسه بتبعت لحد ما تتحدّث.',
      },
      {
        id: 'device-data',
        q: 'بيانات ابني بتطلع من الجهاز؟',
        a: 'مفيش حساب ومفيش سيرفر لجيسيكا. اللي متخزّن على جهازك: كتبك ومفتاحك وتقدمك. واللي بيتبعت وقت الاستخدام محدود، ومنه: مزوّد الذكاء الاصطناعي اللي تختاره في الإعدادات، وبيتبعتله نص السؤال من الكتاب أو اللي بتكتبه، وصورة الواجب لو استخدمت الحل بالكاميرا؛ وتنزيل ملفات كتب الوزارة؛ وتنزيل بيانات لغة لميزة قراءة الصور أول مرة تستخدمها؛ والعداد وGoogle Analytics — شغّالين افتراضيًا وتقفلهم من الإعدادات. النسخة الحالية مبتبعتش بلاغات أخطاء؛ النسخ الأقدم ممكن تبقى لسه بتبعت لحد ما تتحدّث.',
      },
      {
        id: 'more-than-one-child',
        q: 'ينفع أكتر من طفل على نفس الجهاز؟',
        a: 'أيوه. لكل طفل ملف لوحده فيه تقدمه وسلسلته وأوراقه، وبتنقل بينهم في ثانية، والكتب والإعدادات مشتركة على نفس الجهاز.',
      },
    ],
  },
]


// English copy, keyed by the same ids as the Arabic items above. Anything a
// parent reads about privacy must say the same thing in both locales.
const EN = {
  'start-grade': {
    q: 'My child is in a specific grade — where do I start?',
    a: 'Install the app, pick the grade, download the Ministry book and import it. Indexing happens once on your device; after that everything is ready. No account, no sign-up.',
    links: [{ href: `../../grades/`, label: 'Ministry books for every grade' }],
  },
  'needs-internet': {
    q: 'Does the app need internet?',
    a: 'Downloading a book from the Ministry needs a connection; importing a PDF you already have on the device does not. After that, reading, flashcards and saved exams work offline. On-device AI tools need a one-time download on compatible devices, and features that contact an online provider need a connection every time.',
  },
  install: {
    q: 'How do I install the app on my phone?',
    a: 'Android in Chrome: open the ⋮ menu and choose "Install app". iPhone in Safari: the Share button, then "Add to Home Screen". After that it opens like any app, without a browser.',
  },
  'english-help': {
    q: 'How can I help my child with English when they do not understand the lesson?',
    a: 'Start with the written explanation for that lesson, then its video. Every lesson in the video library has a page with the explanation video and the written explanation beside it, organised by grade, unit and lesson number, so you can go straight to your child\'s lesson.',
  },
  'new-curriculum': {
    q: 'Where is the new curriculum explained?',
    a: 'The curriculum is the official Ministry books inside the app, from Primary 1 to Prep 3. Lesson explanations on video are on the site, in the same order as the book: grade, unit, lesson.',
  },
  'repeated-mistakes': {
    q: 'My child keeps missing the same question — what should I do?',
    a: 'Have them practise in the question bank generated from their own book. The questions they miss collect in the mistakes notebook and come back until they stick; repeated mistakes are fixed by short repetition, not long sessions.',
  },
  'content-source': {
    q: 'Does the content come from the Ministry books or somewhere else?',
    a: 'The books are the official Ministry books, served from the Ministry server, and the questions are generated from the same book. The app encourages the student to go back to the official book whenever something is unclear.',
  },
  free: {
    q: 'Is the content really free?',
    a: 'Yes, completely free: no subscription, no paid tier, nothing locked. Reading, study and exams need no key. The AI features are optional: on compatible devices they can run with an on-device model, and connected AI uses the provider you configure in Settings.',
  },
  'ads-tracking': {
    q: 'Are there ads or tracking?',
    a: 'No ads, no subscription, no data selling. There is an anonymous usage counter, on by default and switched off in Settings. Google Analytics also measures: page and lesson opens, device type, approximate area, traffic source, and engagement and scrolling on the page. No cookies and no persistent identifier on the device, no name, no account, nothing a child types; ads and personalised tracking are off. Data is kept for 14 months. The counter provider and Google Analytics see the IP address of the connection like any request on the internet; Jessica does not store it. When the counter is switched off, Google Analytics is not loaded at all. The current version of the app sends no crash reports at all; older versions may still send them until they are updated.',
  },
  'device-data': {
    q: 'Does my child\'s data leave the device?',
    a: 'There is no account and no Jessica server. What stays on your device: your books, your key and your progress. What is sent while you use it is limited, and includes: the AI provider you choose in Settings, which receives the question text from the book or what you type, and the homework photo if you use the camera answer; downloads of the Ministry book files; a one-time download of language data for the image-reading feature; and the counter and Google Analytics — both on by default, switched off in Settings. The current version sends no crash reports; older versions may still send them until they are updated.',
  },
  'more-than-one-child': {
    q: 'Can more than one child use the same device?',
    a: 'Yes. Each child has their own profile with their progress, streak and sheets; you switch between them in a second, and books and settings are shared on the device.',
  },
}

const EN_GROUPS = [
  { title: 'Before you start', ids: ['start-grade', 'needs-internet', 'install'] },
  { title: 'Study and the curriculum', ids: ['english-help', 'new-curriculum', 'repeated-mistakes', 'content-source'] },
  { title: 'Money and privacy', ids: ['free', 'ads-tracking', 'device-data', 'more-than-one-child'] },
]

const AR = {
  up: '../',
  lang: 'ar',
  dir: 'rtl',
  out: 'public/welcome/faq',
  canonical: `${BASE}/welcome/faq/`,
  title: 'أسئلة الأهل الشائعة | Jessica',
  desc:
    'أسئلة أولياء الأمور عن جيسيكا: هل المحتوى مجاني، هل فيه إعلانات أو تتبع، فين شرح المنهج الجديد، إزاي أساعد ابني في الإنجليزي، وكل حاجة على جهازك ولا لأ.',
  ogLocale: 'ar_EG',
  breadcrumb: 'أسئلة الأهل',
  eyebrow: (n) => `لولي الأمر · ${n} سؤال · إجابات قصيرة`,
  h1: 'أسئلة الأهل الشائعة',
  lead:
    'الأسئلة اللي بتتسأل فعلًا قبل ما الطفل يبدأ: فلوس، إعلانات، خصوصية، وفين يلاقي شرح الدرس اللي في المنهج. كل إجابة هنا قصيرة ومطابقة للي التطبيق بيعمله بالفعل.',
  openApp: 'افتح التطبيق مجانًا ←',
  gradesBtn: 'كتب الوزارة',
  ctaTitle: 'سؤالك مش موجود؟',
  ctaText: 'اسأل في جروب الأهل على فيسبوك، أو ابعت لنا على يوتيوب — وبنضيف السؤال هنا لما يتكرر.',
  ctaBtn: 'جروب الأهل ←',
  headerBtn: 'افتح التطبيق',
  footerBrand: '© Jessica — صُنع في مصر 🇪🇬',
  footerLinks: (up) =>
    `<a href="${up}">الرئيسية</a> · <a href="${up}sitemap/">خريطة الموقع</a> · <a href="${up}grades/">كتب الوزارة</a> · <a href="${up}guides/">أدلة المذاكرة</a> · <a href="${up}../">التطبيق</a>`,
  otherLocale: { href: '../en/faq/', label: 'English' },
  groups: GROUPS,
}

const EN_LOCALE = {
  up: '../../',
  lang: 'en',
  dir: 'ltr',
  out: 'public/welcome/en/faq',
  canonical: `${BASE}/welcome/en/faq/`,
  title: "Parents FAQ | Jessica",
  desc:
    'Parents questions about Jessica: is it free, are there ads or tracking, where the new curriculum is explained, how to help with English, and what leaves the device.',
  ogLocale: 'en_US',
  breadcrumb: "Parents FAQ",
  eyebrow: (n) => `For parents · ${n} questions · short answers`,
  h1: 'Parent FAQs',
  lead:
    'The questions parents actually ask before a child starts: money, ads, privacy, and where to find the lesson explanation. Every answer is short and matches what the app does.',
  openApp: 'Open the app for free →',
  gradesBtn: 'Ministry books',
  ctaTitle: "Your question isn't here?",
  ctaText: 'Ask in the parents group on Facebook, or send us a note on YouTube — we add the question here when it keeps coming up.',
  ctaBtn: 'Parents group →',
  headerBtn: 'Open the app',
  footerBrand: '© Jessica — made in Egypt 🇪🇬',
  footerLinks: (up) =>
    `<a href="${up}">Home</a> · <a href="${up}sitemap/">Site map</a> · <a href="${up}grades/">Ministry books</a> · <a href="${up}en/install/">Install Jessica</a> · <a href="${up}../">App</a>`,
  otherLocale: { href: '../../faq/', label: 'العربية' },
  groups: EN_GROUPS,
  en: true,
}

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

function items(loc) {
  if (!loc.en) return loc.groups
  return loc.groups.map((g) => ({
    title: g.title,
    items: g.ids.map((id) => ({ id, ...EN[id] })),
  }))
}

function pairs(loc) {
  // [id, question, answer, links] in page order, for schema and for the test.
  const out = []
  for (const g of loc.groups) {
    const src = loc.en ? g.ids.map((id) => ({ id, ...EN[id] })) : g.items
    for (const it of src) out.push(it)
  }
  return out
}

function jsonld(loc) {
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'FAQPage',
        inLanguage: loc.lang,
        mainEntity: pairs(loc).map((it) => ({
          '@type': 'Question',
          name: it.q,
          acceptedAnswer: { '@type': 'Answer', text: it.a },
        })),
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Jessica', item: `${BASE}/welcome/${loc.en ? 'en/' : ''}` },
          { '@type': 'ListItem', position: 2, name: loc.breadcrumb },
        ],
      },
    ],
  }
}

function body(loc) {
  const up = loc.up
  const groups = items(loc)
    .map((g) => {
      const its = g.items
        .map(
          (it) => `        <details id="${it.id}">
          <summary>${esc(it.q)}</summary>
          <p>${esc(it.a)}</p>
${(it.links ?? []).map((l) => `          <p class="more"><a href="${l.href}">${esc(l.label)} ${loc.en ? '→' : '←'}</a></p>`).join('\n')}
        </details>`,
        )
        .join('\n')
      return `      <h2 class="faq-group">${esc(g.title)}</h2>
      <div class="faq">
${its}
      </div>`
    })
    .join('\n')

  const count = pairs(loc).length
  return `
<section class="hero" style="grid-template-columns:1fr;padding-bottom:10px">
  <div>
    <span class="eyebrow">${esc(loc.eyebrow(count))}</span>
    <h1>${esc(loc.h1)}</h1>
    <p class="lead">${esc(loc.lead)}</p>
    <div class="hero-actions"><a class="btn" href="${up}../">${esc(loc.openApp)}</a><a class="btn ghost" href="${up}grades/">${esc(loc.gradesBtn)}</a></div>
  </div>
</section>

<section>
${groups}
</section>

<section class="cta">
  <h2>${esc(loc.ctaTitle)}</h2>
  <p>${esc(loc.ctaText)}</p>
  <a class="btn" href="https://www.facebook.com/groups/1892261725467926" target="_blank" rel="noreferrer noopener">${esc(loc.ctaBtn)}</a>
</section>
`
}

function page(loc) {
  const up = loc.up
  const arHref = loc.en ? '../../faq/' : './'
  const enHref = loc.en ? './' : '../en/faq/'
  return `<!doctype html>
<html lang="${loc.lang}" dir="${loc.dir}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${loc.title}</title>
<meta name="description" content="${loc.desc}">
<meta name="robots" content="index,follow,max-image-preview:large">
<link rel="canonical" href="${loc.canonical}">
<link rel="alternate" hreflang="ar" href="${BASE}/welcome/faq/">
<link rel="alternate" hreflang="en" href="${BASE}/welcome/en/faq/">
<link rel="alternate" hreflang="x-default" href="${BASE}/welcome/faq/">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Jessica">
<meta property="og:locale" content="${loc.ogLocale}">
<meta property="og:url" content="${loc.canonical}">
<meta property="og:title" content="${loc.title}">
<meta property="og:description" content="${loc.desc}">
<meta property="og:image" content="${BASE}/og.jpg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${loc.title}">
<meta name="twitter:description" content="${loc.desc}">
<meta name="twitter:image" content="${BASE}/og.jpg">
<link rel="icon" href="${up}../icons/icon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="${up}../icons/icon-192.png">
<link rel="stylesheet" href="${up}style.css">
<style>
.faq-group{margin:30px 0 10px;font-size:20px}
.faq-group:first-of-type{margin-top:10px}
.faq .more{margin-top:8px;font-size:13px}
.faq .more a{font-weight:800}
</style>
<script type="application/ld+json">
${JSON.stringify(jsonld(loc))}
</script>
</head>
<body>
<div class="bg-glow"></div>
<header><div class="wrap nav"><a class="brand" href="${up}"><span class="mark">J</span><span>jessica<i>.</i></span></a><a class="btn sm" href="${up}../">${esc(loc.headerBtn)}</a></div></header>
<main><div class="wrap">${body(loc)}
</div></main>
<footer><div class="wrap foot"><span>${loc.footerBrand}</span><span>${loc.footerLinks(up)} · <a href="${loc.otherLocale.href}" hreflang="${loc.en ? 'ar' : 'en'}">${loc.otherLocale.label}</a></span></div></footer>
</body>
</html>
`
}

for (const loc of [AR, EN_LOCALE]) {
  fs.mkdirSync(path.join(loc.out), { recursive: true })
  fs.writeFileSync(path.join(loc.out, 'index.html'), page(loc))
}

console.log(
  `generate-faq: ar ${pairs(AR).length} question(s) -> ${AR.out}/index.html; en ${pairs(EN_LOCALE).length} -> ${EN_LOCALE.out}/index.html`,
)
