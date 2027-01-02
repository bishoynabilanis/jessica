/**
 * Writes the grades index and the nine grade index pages under public/welcome/grades/.
 *
 * Do not run this script on its own. It rewrites only the files it owns; the 45
 * subject pages around them, their shared head tags, the install footer link and
 * the feed link all come from the rest of the chain. Use `npm run content:grades`,
 * which runs this script and everything that must follow it, in order.
 */
import fs from 'node:fs'
import { SITEMAP_ARTICLES, SITEMAP_PAGES, urlsetDocument, writeSitemapIndex } from './sitemap-files.mjs'
import { FEATURES } from './features-data.mjs'
import { VIDEOS } from './watch-videos-data.mjs'
import { GRADE_SLUG } from './subject-links.mjs'
import { SUBJECT_META } from './subjects-data.mjs'
import { TOC_UNITS } from './toc-units.mjs'
import path from 'node:path'
import { execSync } from 'node:child_process'

const BLOB = 'https://elearnningcontent.blob.core.windows.net/elearnningcontent'
const source = fs.readFileSync('src/data/officialBooks.ts', 'utf8')
const re =
  /id: '([^']+)',\s*grade: (\d),\s*subject: '([^']+)',\s*term: '([^']+)',\s*title: '([^']+)',\s*url: file\('([^']+)'\),\s*sizeMb: ([\d.]+),\s*language: '([^']+)'/g

const books = []
let match
while ((match = re.exec(source))) {
  books.push({
    id: match[1],
    grade: Number(match[2]),
    subject: match[3],
    term: match[4],
    title: match[5],
    url: `${BLOB}/${match[6]}`,
    sizeMb: Number(match[7]),
    language: match[8],
  })
}

const LABELS = {
  1: ['الأول الابتدائي', 'First Primary', 'primary-1'],
  2: ['الثاني الابتدائي', 'Second Primary', 'primary-2'],
  3: ['الثالث الابتدائي', 'Third Primary', 'primary-3'],
  4: ['الرابع الابتدائي', 'Fourth Primary', 'primary-4'],
  5: ['الخامس الابتدائي', 'Fifth Primary', 'primary-5'],
  6: ['السادس الابتدائي', 'Sixth Primary', 'primary-6'],
  7: ['الأول الإعدادي', 'First Preparatory', 'prep-1'],
  8: ['الثاني الإعدادي', 'Second Preparatory', 'prep-2'],
  9: ['الثالث الإعدادي', 'Third Preparatory', 'prep-3'],
}

const STAGE = {
  1: { stage: 'المرحلة الابتدائية', about: 'الصف الأول الابتدائي هو أول سنة في المرحلة الابتدائية، وهدفه تعليم الحروف والأرقام والقراءة والكتابة. الأفضل مراجعة الكتب مع الطفل ١٠ دقايق كل يوم بدل جلسات طويلة.', why: 'المنهج في أولى ابتدائي بيبني الأساس: لو الطفل قرأ وكتب كويس من هنا، كل السنوات اللي بعده بتبقى أسهل.' },
  2: { stage: 'المرحلة الابتدائية', about: 'الصف الثاني الابتدائي بيبني على أساس الأول: قراءة نصوص أطول، جمع وطرح بأرقام أكبر، وعلوم عن نفسك وبيئتك والسماء بالليل. الكتب بتزوّد التدريبات تدريجيًا عشان الطفل يثبّت المهارة قبل اللي بعدها.', why: 'لو الطفل اتأخر في القراءة هنا، التأخير بيكبر في تالتة ورابعة، فمراجعة أسبوعية بسيطة بتوفر مجهود كبير بعدين.' },
  3: { stage: 'المرحلة الابتدائية', about: 'الصف الثالث الابتدائي بيدخل مفاهيم جديدة زي «قواعد الضرب» و«القسمة» في الرياضيات، وكتاب علوم (Discover) عن الجسم الصحي والبيئة، وممكن يطلب من الطفل يفكر مش يحفظ بس. والكتب الرسمية هي المرجع الأساسي للمذاكرة.', why: 'ثالثة ابتدائي أول سنة بيظهر فيها فرق واضح بين طالب فاهم وطالب حافظ، والكتب الرسمية بتديك نفس ترتيب المنهج.' },
  4: { stage: 'المرحلة الابتدائية', about: 'الصف الرابع الابتدائي فيه كتب في علوم ورياضيات ودراسات ولغات. مع تعدد الكتب، تنظيم المذاكرة بيفيد أكتر من طول الساعات.', why: 'مع تعدد المواد، الطالب اللي عنده خطة أسبوعية بسيطة بيفضل متقدم من غير ضغط آخر السنة.' },
  5: { stage: 'المرحلة الابتدائية', about: 'الصف الخامس الابتدائي بيكبّر المفاهيم: أعداد عشرية في الرياضيات، وكتب علوم ودراسات ولغات. الأفضل تذاكر الفكرة بالفهم مش بالحفظ.', why: 'خامسة بتبدأ تجهيز الطالب للإعدادي، فالمهارات اللي بتتبني فيها بتظهر نتيجتها في أولى إعدادي.' },
  6: { stage: 'المرحلة الابتدائية', about: 'الصف السادس الابتدائي آخر سنة ابتدائي، وهدفه تثبيت الأساس قبل نقلة الإعدادي. الأفضل فيها مراجعة الأساسيات من الكتب الرسمية بهدوء.', why: 'سادسة ابتدائي فرصة أخيرة لتقوية القراءة والرياضيات قبل ما المواد تزيد في الإعدادي.' },
  7: { stage: 'المرحلة الإعدادية', about: 'الصف الأول الإعدادي أول نقلة حقيقية في طريقة المذاكرة: كتب في مواد أكتر، وده بيحتاج تنظيم في المذاكرة. الكتب الرسمية هي المرجع الأساسي للمذاكرة.', why: 'أولى إعدادي بتحدد عادة المذاكرة لباقي الإعدادي، والبداية المنظمة بتوفر تعب كبير بعدين.' },
  8: { stage: 'المرحلة الإعدادية', about: 'الصف الثاني الإعدادي فيه كتب في العلوم والرياضيات والدراسات واللغات. الأفضل الرجوع للكتاب نفسه مش الملخصات بس.', why: 'ثانية إعدادي سنة الفرق: اللي بيفهم من الكتاب بيحل أي صيغة سؤال، واللي بيحفظ بيقع في أول سؤال مختلف.' },
  9: { stage: 'المرحلة الإعدادية', about: 'الصف الثالث الإعدادي سنة الشهادة الإعدادية، والكتب الرسمية هي المرجع الأساسي للمذاكرة.', why: 'في سنة الشهادة، حل امتحانات سنوات سابقة على نفس المنهج بيفرق أكتر من أي حاجة تانية.' },
}

const SUBJECT_AR = {
  English: 'إنجليزي',
  Arabic: 'عربي',
  Mathematics: 'رياضيات',
  Science: 'علوم',
  'Social Studies': 'دراسات اجتماعية',
  French: 'فرنساوي',
  German: 'ألماني',
  Religion: 'تربية دينية',
}


const FAQ = {
  1: [
    ['ابني لسه بيتعلم الحروف، الكتب دي مناسبة؟', 'أيوه، فهرس كتاب العربي بيبدأ بوحدة «أسرتي» وحروفها (أ ب م ح ج د خ ت). ابدأ بجلسة ١٠ دقايق يوميًا، وخلي الطفل يقرأ بصوت عالي قبل ما تحل أي تدريب.'],
    ['إيه أهم حاجة أتابعها في أولى ابتدائي؟', 'القراءة والكتابة أكتر من الحفظ. لو الطفل قدر يقرأ كلمة جديدة ويكتبها لوحده، يبقى الأساس سليم وهيكمل أسهل في تانية وتالتة.'],
  ],
  2: [
    ['إيه أهم مهارة في تانية ابتدائي؟', 'القراءة بطلاقة والجمع والطرح الذهني. لو الطفل لسه بيعدّ على صواحبه، خصص ٥ دقايق يوميًا لجدول الضرب البسيط والجمع السريع.'],
    ['ابني بينسى اللي ذاكره، أعمل إيه؟', 'النسيان طبيعي. راجع نفس الدرس بعد يوم وبعد ٣ أيام وبعد أسبوع. المراجعة القصيرة المتكررة أقوى من جلسة طويلة واحدة.'],
  ],
  3: [
    ['إيه اللي في كتب تالتة ابتدائي للترم الأول عن الضرب والعلوم؟', 'فهرس كتاب الرياضيات للترم الأول في تالتة ابتدائي فيه «قواعد الضرب» و«القسمة»، ومعاها كتاب علوم (Discover) بيتكلم عن الجسم الصحي والبيئة حواليك. لو الأساس ده اتأسس صح، رابعة وخامسة ممكن يبقوا أسهل.'],
    ['إزاي أخلي الطفل يحب العلوم؟', 'اربط الدرس بحاجة من البيت: النبات اللي على البلكونة، المية والنور. بعدها اقرأ الدرس من الكتاب واسأله سؤال واحد يشرحه بكلامه.'],
  ],
  4: [
    ['المنهج الجديد في رابعة ابتدائي صعب؟', 'المواد كترت مش لأن كل مادة صعبة، لكن لأن التنظيم بقى مهم. خطة أسبوعية بسيطة (مادة كل يوم) أفضل من مذاكرة كل المواد آخر الأسبوع.'],
    ['إزاي أوزع وقت المذاكرة في رابعة؟', 'ممكن تبدأ بـ٤٥ دقيقة يوميًا: ٢٠ دقيقة قراءة من الكتاب، ١٥ دقيقة حل أسئلة، و١٠ دقايق مراجعة سريعة للدرس القديم.'],
  ],
  5: [
    ['إزاي أجهز لخامسة والإعدادي قريب؟', 'خامسة فيها الأعداد العشرية وقراءة نصوص أطول. ركز على الفهم والتدريب، مش على حفظ الملخصات، وممكن تلاقي أولى إعدادي أسهل.'],
    ['لو الطفل بيتلخبط في الأعداد العشرية؟', 'لو الطفل بيتلخبط في العشرية، راجع القسمة الأول وبعدها كمّل.'],
  ],
  6: [
    ['إيه اللي لازم يخلص قبل الإعدادي؟', 'القراءة بطلاقة، العمليات الحسابية الأساسية، ومعرفة إزاي يلخص درس بكلامه. لو التلاتة دول تمام، الانتقال للإعدادي هيكون أسهل.'],
    ['إزاي أتعامل مع ضغط سادسة ابتدائي؟', 'قسّم الأسبوع: ٣ أيام مواد أساسية ويوم مراجعة ويوم حل امتحان. الجلسات القصيرة المنتظمة غالبًا أسهل في الالتزام من جلسة طويلة آخر الأسبوع.'],
  ],
  7: [
    ['أولى إعدادي نقلة صعبة؟', 'هي نقلة في الكم مش في النوع: مواد أكتر ومفاهيم أعمق. الفرق الحقيقي إن الطالب يبدأ يعتمد على الكتاب والملاحظات بدل الحفظ قبل الامتحان.'],
    ['إزاي أذاكر الرياضيات في أولى إعدادي؟', 'افهم القانون أولًا، بعدها حل ٣ أمثلة من الكتاب، وبعدها ٥ أسئلة من غير ما تبص على الحل. أي قانون مش قادر تشرحه بكلامك يبقى لسه محتاج مراجعة.'],
  ],
  8: [
    ['إزاي أحسن درجة العلوم في تانية إعدادي؟', 'العلوم هنا بتبدأ تربط مفاهيم: اقرأ الدرس، ارسم مخطط بسيط بأيدك، وبعدها حل أسئلة الكتاب. الرسم والمخطط بيثبتوا المعلومة أكتر من إعادة القراءة.'],
    ['ثانية إعدادي محتاجة حفظ أكتر؟', 'الفهم والربط بيساعدوا أكتر من الحفظ لوحده. جرّب تشرح الدرس بكلامك وتقارن بين فكرتين من الكتاب.'],
  ],
  9: [
    ['إيه أفضل طريقة مراجعة لتالتة إعدادي؟', 'ابدأ بمراجعة الفكرة من الكتاب، بعدها حل امتحان كامل بتوقيت، وبعدها راجع الغلطات فقط. التصحيح أهم من حل امتحانات كتير من غير مراجعة.'],
    ['هل حل امتحانات سنوات سابقة مهم؟', 'حل امتحانات سابقة بيساعدك تعرف شكل الأسئلة ونقط ضعفك. حل عدد أقل بتركيز وتصحيح أفضل من عدد كبير من غير مراجعة الغلط.'],
  ],
}

const PREP3_FAQ = [
  ['إيه الفرق بين تالتة إعدادي والسنين اللي قبلها؟', 'تالتة إعدادي هي سنة الشهادة الإعدادية. المذاكرة المنتظمة من أول شهر غالبًا أسهل وأفضل من مذاكرة مكثفة آخر السنة.'],
  ['إزاي أوزّع المواد على أسبوع؟', 'مش كل مادة كل يوم. اختار ٣ مواد «أساسية» (رياضيات + علوم + لغة) بجلسة يومية قصيرة، ووزّع الباقي على ٣ أيام في الأسبوع. الجلسة القصيرة المتكررة غالبًا أسهل من الجلسة الطويلة مرة واحدة.'],
  ['أذاكر من الكتاب ولا من الملخصات؟', 'الكتاب الرسمي هو أساس المذاكرة، والملخص مفيد للمراجعة السريعة بعد ما تكون فهمت. القاعدة: افهم من الكتاب، راجع من الملخص، وامتحن نفسك من الأسئلة.'],
  ['ابني بيذاكر ساعات وبينسى — السبب إيه؟', 'غالبًا بيقرأ من غير استرجاع. القراءة بتدّي إحساس بالفهم، لكن اللي بيثبّت هو إنه يقفل الكتاب ويكتب أو يحكي اللي فهمه. جرّب أسبوع: ٣ جمل مكتوبة بعد كل درس.'],
  ['لو الدرجة قليلة في نصف السنة، ينفع ألحق؟', 'أيوه، وبشرط واحد: تعرف المهارة الناقصة بالتحديد. مراجعة المنهج كله من الأول غالبًا بتضيّع الوقت. راجع الأخطاء، وحدد ٣ مهارات، واشتغل عليهم أسبوعين، وقيس تاني.'],
]

const SHARED_FAQ = [
  ['هل الكتب دي رسمية؟', 'أيوه، كل الكتب بروابط مباشرة من سيرفر وزارة التربية والتعليم، وحقوق الطبع محفوظة للوزارة. التطبيق نفسه مجاني وبيشتغل على جهازك.'],
  ['إزاي أذاكر من غير إنترنت؟', 'نزّل الكتاب مرة واحدة واستورده في تطبيق Jessica. بعد كده القراءة والبطاقات والملاحظات تشتغل أوفلاين.'],
  ['مادتي مش موجودة في الكتالوج، أعمل إيه؟', 'استورد أي PDF من جهازك داخل التطبيق، وجيسيكا تفهرسه وتديك أسئلة منه زي أي كتاب رسمي.'],
]

const esc = (value) => String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

const titleHtml = (title) =>
  /[A-Za-z]/.test(title) && !/[\u0600-\u06FF]/.test(title)
    ? `<span dir="ltr" style="unicode-bidi:isolate">${esc(title)}</span>`
    : `<span dir="auto" style="unicode-bidi:isolate">${esc(title)}</span>`
const unitWord = (n) => (n === 1 ? 'وحدة' : n === 2 ? 'وحدتين' : `${n} وحدات`)

const PREP3_BOOK_SUBJECTS = {
  Arabic: 'اللغة العربية',
  English: 'اللغة الإنجليزية',
  French: 'اللغة الفرنسية',
  ICT: 'تكنولوجيا المعلومات',
}
const BOOK_LANGUAGE_AR = { ar: 'بالعربي', en: 'بالإنجليزي', fr: 'بالفرنساوي' }

function prep3DownloadLabel(book) {
  const subject = PREP3_BOOK_SUBJECTS[book.subject] || SUBJECT_AR[book.subject] || book.subject
  const isLanguageSubject = ['Arabic', 'English', 'French'].includes(book.subject)
  const edition = isLanguageSubject ? '' : BOOK_LANGUAGE_AR[book.language] || book.language
  return `تحميل PDF: ${subject}${edition ? ` ${edition}` : ''}`
}

const BASE = 'https://bishoynabilanis.github.io/jessica'

const outRoot = 'public/welcome/grades'
// Grade number per page slug, and the Term-1 English playlists read from the watch
// pages' own map (scripts/watch-playlists.mjs) instead of a second copy of the ids.
const GRADE_NUMBER = { 'primary-1': 1, 'primary-2': 2, 'primary-3': 3, 'primary-4': 4, 'primary-5': 5, 'primary-6': 6, 'prep-1': 7, 'prep-2': 8, 'prep-3': 9 }
// The grade pages approved for the playlist line (idea 336, extended by idea 337 to the
// three primary grades whose playlists the map holds). Primary 3 and Primary 6 have no
// Term-1 English playlist on the channel, so they carry no line.
const PLAYLIST_GRADE_PAGES = new Set(['primary-1', 'primary-2', 'primary-4', 'primary-5', 'prep-1', 'prep-2', 'prep-3'])
const PLAYLIST_T1 = (() => {
  try {
    const src = fs.readFileSync(path.join('scripts', 'watch-playlists.mjs'), 'utf8')
    const body = /ENGLISH_PLAYLISTS_T1\s*=\s*\{([\s\S]*?)\}/.exec(src)
    if (!body) return {}
    return Object.fromEntries([...body[1].matchAll(/(\d+):\s*'([A-Za-z0-9_-]+)'/g)].map((m) => [Number(m[1]), m[2]]))
  } catch {
    return {}
  }
})()
// This script owns two things: the grades index and the nine grade index pages.
// The 45 subject pages under them belong to scripts/generate-subjects.mjs, which
// `npm run content` and `npm run content:grades` run right after this script.
// Wiping the directory here deleted all 45 of them, and running this script on
// its own put back only the 9 index pages — so the wipe is gone (every file this
// script owns is rewritten in place, nothing needs deleting) and the inventory
// is checked at the end instead: scripts/welcome-subject-pages.json lists every
// subject page that must exist, and a run that leaves one missing fails loudly
// rather than finishing quietly.
const SUBJECT_PAGES = JSON.parse(fs.readFileSync('scripts/welcome-subject-pages.json', 'utf8'))

function missingSubjectPages() {
  return SUBJECT_PAGES.filter((file) => !fs.existsSync(file))
}
// The guard can only protect what it knows about: a subject page added without
// updating the list would be invisible to it, so an unlisted page is an error too.
function unlistedSubjectPages() {
  const known = new Set(SUBJECT_PAGES)
  const found = []
  for (const grade of fs.readdirSync(outRoot, { withFileTypes: true })) {
    if (!grade.isDirectory()) continue
    const gradeDir = path.join(outRoot, grade.name)
    for (const subject of fs.readdirSync(gradeDir, { withFileTypes: true })) {
      if (!subject.isDirectory()) continue
      const file = path.join(gradeDir, subject.name, 'index.html')
      if (fs.existsSync(file) && !known.has(file)) found.push(file)
    }
  }
  return found.sort()
}
if (!fs.existsSync(outRoot)) fs.mkdirSync(outRoot, { recursive: true })

function page(grade, { title, description, body, slug }) {
  return `<!doctype html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title>
<meta name="description" content="${description}">
<meta name="robots" content="index,follow,max-image-preview:large">
<link rel="canonical" href="${BASE}/welcome/grades/${slug}/">
<link rel="alternate" hreflang="ar" href="${BASE}/welcome/grades/${slug}/">
<link rel="alternate" hreflang="en" href="${BASE}/welcome/en/grades/${slug}/">
<link rel="alternate" hreflang="x-default" href="${BASE}/welcome/grades/${slug}/">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Jessica">
<meta property="og:locale" content="ar_EG">
<meta property="og:url" content="${BASE}/welcome/grades/${slug}/">
<meta property="og:title" content="${title}">
<meta property="og:description" content="${description}">
<meta property="og:image" content="${BASE}/og.jpg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${title}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${title}">
<meta name="twitter:description" content="${description}">
<meta name="twitter:image" content="${BASE}/og.jpg">
<link rel="icon" href="../../../icons/icon.svg" type="image/svg+xml">
<link rel="stylesheet" href="../../style.css">
<style>
.term-review a,a.term-review,.grade-playlist a,a.grade-playlist{display:inline-flex;align-items:center;min-height:44px;padding:11px 8px}

  .grade-hero { padding: 60px 0 20px; text-align: center; }
  .grade-hero h1 { font-size: clamp(30px, 4vw, 46px); margin: 12px 0; }
  .grade-hero p { color: var(--muted); max-width: 680px; margin-inline: auto; }
  .books-table { width: 100%; border-collapse: collapse; margin-top: 22px; overflow: hidden; border-radius: 18px; }
  .books-table th, .books-table td { border-bottom: 1px solid var(--line); padding: 12px 14px; text-align: right; font-size: 13px; }
  .books-table th { background: rgba(255,255,255,.04); color: var(--muted); font-weight: 700; }
  .books-table a { color: var(--mint); font-weight: 700; }
  .book-link { display: inline-flex; padding: 6px 12px; border-radius: 999px; border: 1px solid rgba(46,230,197,.3); background: rgba(46,230,197,.08); }
${grade === 9 ? `  @media (max-width: 440px) {
    .books-table { table-layout: fixed; }
    .books-table th, .books-table td { padding-inline: 5px; overflow-wrap: anywhere; }
    .books-table th:nth-child(1) { width: 25%; }
    .books-table th:nth-child(2) { width: 27%; }
    .books-table th:nth-child(3) { width: 14%; }
    .books-table .book-link { display: block; padding-inline: 5px; border-radius: 14px; }
  }
` : ''}  .grade-nav { display: flex; flex-wrap: wrap; gap: 8px; justify-content: center; margin-top: 26px; }
  .grade-nav a { font-size: 12px; font-weight: 700; border: 1px solid var(--line); border-radius: 999px; padding: 8px 14px; color: var(--muted); }
  .grade-nav a:hover { color: var(--text); }
  .note { font-size: 12px; color: var(--muted); line-height: 1.9; margin-top: 16px; }
  .about { display: grid; gap: 18px; margin-top: 34px; }
  .about p { color: var(--muted); line-height: 2; font-size: 14px; }
  .about h2 { font-size: 22px; margin-bottom: 10px; }
  .chips { display: flex; flex-wrap: wrap; gap: 8px; margin: 4px 0 14px; }
  .chips span { border: 1px solid rgba(46,230,197,.28); background: rgba(46,230,197,.07); color: var(--mint); border-radius: 999px; padding: 6px 14px; font-size: 12px; font-weight: 700; }
  .why { display: grid; gap: 10px; grid-template-columns: repeat(3, 1fr); }
  .why div { border: 1px solid var(--line); border-radius: 16px; padding: 12px 14px; background: rgba(255,255,255,.03); font-size: 12px; color: var(--muted); line-height: 1.8; }
  .why b { display: block; color: var(--text); font-size: 13px; margin-bottom: 2px; }
  @media (max-width: 760px) { .why { grid-template-columns: 1fr; } }
  .faq { margin-top: 30px; }
  .faq h2 { font-size: 22px; margin-bottom: 12px; }
  .faq details { border: 1px solid var(--line); border-radius: 16px; padding: 14px 16px; background: rgba(255,255,255,.03); margin-bottom: 8px; }
  .faq summary { cursor: pointer; font-weight: 700; font-size: 14px; }
  .faq p { margin-top: 8px; color: var(--muted); font-size: 13px; line-height: 1.9; }
  .related { margin-top: 30px; }
  .related h2 { font-size: 20px; margin-bottom: 10px; }
  .rel-grid { display: flex; flex-wrap: wrap; gap: 8px; }
  .rel-grid a { border: 1px solid var(--line); border-radius: 999px; padding: 8px 14px; font-size: 12px; font-weight: 700; color: var(--muted); }
  .rel-grid a:hover { color: var(--text); border-color: rgba(46,230,197,.35); }
  .exam { margin-top: 34px; border: 1px solid rgba(46,230,197,.28); background: rgba(46,230,197,.06); border-radius: 20px; padding: 20px; }
  .exam h2 { font-size: 21px; margin-bottom: 10px; }
  .exam p { color: var(--muted); font-size: 14px; line-height: 2; }
  .exam ol { margin: 12px 0 8px; padding-inline-start: 20px; display: grid; gap: 8px; }
  .exam li { color: var(--muted); font-size: 13px; line-height: 1.95; }
  .exam li b { color: var(--text); }
</style>
<script type="application/ld+json">
{"@context":"https://schema.org","@type":"CollectionPage","name":"${title}","description":"${description}","url":"${BASE}/welcome/grades/${slug}/","inLanguage":"ar"}
</script>
<script type="application/ld+json">
{"@context":"https://schema.org","@type":"FAQPage","mainEntity":${body.faqJson}}
</script>
<script type="application/ld+json">
{"@context":"https://schema.org","@type":"BreadcrumbList","itemListElement":[
  {"@type":"ListItem","position":1,"name":"Jessica","item":"${BASE}/welcome/"},
  {"@type":"ListItem","position":2,"name":"كتب الوزارة","item":"${BASE}/welcome/grades/"},
  {"@type":"ListItem","position":3,"name":"${body.gradeLabel}","item":"${BASE}/welcome/grades/${slug}/"}
]}
</script>
</head>
<body>
<div class="bg-glow"></div>
<header><div class="wrap nav"><a class="brand" href="../../"><span class="mark">J</span><span>jessica<i>.</i></span></a><a class="btn sm" href="../../../">افتح التطبيق</a></div></header>
<main>
<div class="wrap">
<section class="grade-hero">
  <span class="eyebrow">🇪🇬 كتب وزارة التربية والتعليم</span>
  <h1>${body.heading}</h1>
  <p>${body.intro}</p>
  <div class="hero-actions" style="justify-content:center">
    <a class="btn" href="../../../">افتح Jessica مجانًا ←</a>
    <a class="btn ghost" href="../../#install">طريقة التثبيت</a>
    <button class="btn ghost" type="button" onclick="navigator.share ? navigator.share({ title: document.title, url: location.href }).catch(function(){}) : window.open('https://wa.me/?text=' + encodeURIComponent(document.title + ' ' + location.href), '_blank')">🔗 شارك الصفحة</button>
  </div>
</section>
<section>
  <div class="section-head"><h2>الكتب المتاحة</h2><p>روابط رسمية مباشرة من سيرفر الوزارة. نزّل الكتاب واستورده في التطبيق مرة واحدة.</p></div>
  <table class="books-table">
    <thead><tr><th>المادة</th><th>الكتاب</th><th>الحجم</th><th>التحميل</th></tr></thead>
    <tbody>${body.rows}</tbody>
  </table>
  <p class="note">${body.note}</p>
  <div class="grade-nav">${body.nav}${body.watch || ''}${body.articles || ''}${body.learn || ''}${body.review || ''}${body.playlist || ''}${body.blog || ''}<a href="../../quiz/${body.slug}/">⏱️ اختبر نفسك</a><a href="../../guides/">📘 أدلة المذاكرة</a></div>
</section>
<section class="about">
  <div>
    <h2>عن الصف ${body.gradeLabel}</h2>
    <p>${body.about}</p>
    <div class="chips">${body.chips}</div>
  </div>
</section>
${body.unitsHtml}
${body.studyHtml}
${body.parentHtml}
<section class="faq">
  <h2>أسئلة شائعة عن الصف ${body.gradeLabel}</h2>
  ${body.faqHtml}
</section>
${body.examHtml}
<section class="related">
  <h2>روابط مهمة</h2>
  <div class="rel-grid">${body.related}</div>
</section>
</div>
</main>
<footer><div class="wrap foot"><span>© Jessica — صُنع في مصر 🇪🇬</span><span><a href="../../">الرئيسية</a> · <a href="../../sitemap/">خريطة الموقع</a> · <a href="${BASE}/welcome/faq/">أسئلة الأهل</a> · <a href="../../../#/disclaimer">إخلاء المسؤولية</a></span></div></footer>
</body>
</html>`
}

const nav = Object.entries(LABELS)
  .map(([g, [ar, en, slug]]) => `<a href="../${slug}/">${ar}</a>`)
  .join('')

for (const [gradeKey, [arLabel, enLabel, slug]] of Object.entries(LABELS)) {
  const grade = Number(gradeKey)
  const list = books
    .filter((book) => book.grade === grade && book.term === 'Term 1')
    .sort((a, b) => a.subject.localeCompare(b.subject))

  const rows = list
    .map(
      (book) =>
        `<tr><td>${book.subject}</td><td>${book.title}</td><td>${book.sizeMb} MB</td><td><a class="book-link" href="${book.url}" target="_blank" rel="noreferrer">${grade === 9 ? esc(prep3DownloadLabel(book)) : 'تحميل PDF'}</a></td></tr>`,
    )
    .join('')

  const heading = `كتب الوزارة — الصف ${arLabel}`
  const intro = `كل كتب وزارة التربية والتعليم المتاحة للصف ${arLabel} (${enLabel}) للترم الأول، بروابط رسمية مباشرة. نزّل أي كتاب واستورده في Jessica مرة واحدة، وبعدها تقرأه وتذاكر منه بدون إنترنت.`
  const description = `تحميل كتب الوزارة الرسمية للصف ${arLabel} (${enLabel}) الترم الأول — ${list.length} ${list.length >= 3 && list.length <= 10 ? 'كتب' : 'كتاب'} بروابط مباشرة، مع تطبيق Jessica المجاني للمذاكرة بالذكاء الاصطناعي.`
  const note =
    'حقوق الطبع والنشر ملك وزارة التربية والتعليم. الروابط منشورة على سيرفرات الوزارة الرسمية، والاستخدام للمذاكرة الشخصية فقط. لو مادتك مش موجودة تقدر تستورد أي PDF من جهازك داخل التطبيق.'
  const stage = STAGE[grade]
  const subjects = [...new Set(list.map((book) => book.subject))]
  const chips = subjects.map((subject) => `<span>${SUBJECT_AR[subject] || subject}</span>`).join('')
  const tocOf = (book) => (TOC_UNITS[book.id] || []).filter((u) => !/not captured/i.test(u))
  const withToc = list.filter((book) => tocOf(book).length)
  const editionOf = (subject) => {
    const same = list.filter((b) => b.subject === subject && tocOf(b).length)
    return same.find((b) => b.language === 'ar') || same[0]
  }
  const unitTotal = subjects.reduce((n, subject) => n + (editionOf(subject) ? tocOf(editionOf(subject)).length : 0), 0)
  const tocSubjects = subjects.filter((subject) => editionOf(subject)).length
  const about = `${stage.about} في ${arLabel} ${list.length} ${list.length >= 3 && list.length <= 10 ? 'كتب رسمية' : 'كتاب رسمي'} للترم الأول في ${subjects.length} مواد (${subjects.map((subject) => SUBJECT_AR[subject] || subject).join('، ')})، والفهارس الموثقة فيها ${unitTotal} عنوان (وحدات أو فصول) في ${tocSubjects} مواد، من نسخة واحدة لكل مادة${withToc.length < list.length ? `، ${list.length - withToc.length === 1 ? 'وكتاب واحد فهرسه قريبًا' : list.length - withToc.length === 2 ? 'وكتابين فهرسهم قريبًا' : `و${list.length - withToc.length} كتب فهرسهم قريبًا`}` : ''}.`
  const whyIntro = ''
  const faqItems =
    grade === 9
      ? [...(FAQ[grade] || []), ...PREP3_FAQ]
      : [...(FAQ[grade] || [])]
  const faqHtml = faqItems.map(([q, a]) => `<details><summary>${q}</summary><p>${a}</p></details>`).join('')
  const faqJson = JSON.stringify(
    faqItems.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })),
  )

  const all = Object.values(LABELS)
  const at = all.findIndex(([, , s]) => s === slug)
  const prev = at > 0 ? all[at - 1] : null
  const next = at >= 0 && at < all.length - 1 ? all[at + 1] : null
  const gradeTopics = {
    'primary-1': [['primary-kid', '🧸 مساعدة طفلك في القراءة والحساب'], ['study-plan', '🗓️ جدول مذاكرة للصغار']],
    'primary-2': [['primary-kid', '🧸 مساعدة طفلك في القراءة والحساب'], ['study-plan', '🗓️ جدول مذاكرة للصغار']],
    'primary-3': [['primary-kid', '🧸 مساعدة طفلك في القراءة والحساب'], ['memorization', '🧩 إزاي تحفظ بدون نسيان']],
    'primary-4': [['study-plan', '🗓️ جدول مذاكرة'], ['math', '➗ إزاي تذاكر رياضيات'], ['memorization', '🧩 إزاي تحفظ']],
    'primary-5': [['study-plan', '🗓️ جدول مذاكرة'], ['math', '➗ إزاي تذاكر رياضيات'], ['word-problems', '🧮 حل المسائل الكلامية']],
    'primary-6': [['math', '➗ إزاي تذاكر رياضيات'], ['word-problems', '🧮 حل المسائل الكلامية'], ['study-notes', '🗒️ ملاحظات الحصة']],
    'prep-1': [['math', '➗ إزاي تذاكر رياضيات'], ['study-notes', '🗒️ ملاحظات الحصة'], ['focus', '🎯 التركيز والتشتت']],
    'prep-2': [['math', '➗ إزاي تذاكر رياضيات'], ['word-problems', '🧮 حل المسائل الكلامية'], ['science', '🔬 مذاكرة العلوم']],
    'prep-3': [['midyear', '📆 خطة امتحانات نصف السنة'], ['exam-anxiety', '🧠 قلق الامتحان'], ['word-problems', '🧮 حل المسائل الكلامية'], ['math', '➗ إزاي تذاكر رياضيات']],
  }
  const rel = [
    `<a href="../../quiz/${slug}/">⏱️ اختبار رياضيات ${arLabel}</a>`,
    ...(gradeTopics[slug] || []).map(([topicSlug, label]) => `<a href="../../topics/${topicSlug}/">${label}</a>`),
    `<a href="../../install/">📲 تثبيت التطبيق على الموبايل</a>`,
    `<a href="../../topics/">🧭 مواضيع المذاكرة</a>`,
    `<a href="../../guides/exam-week/">🗓️ خطة آخر أسبوع قبل الامتحان</a>`,
    `<a href="../../guides/study-method/">📖 إزاي تذاكر من الكتاب</a>`,
  ]
  if (prev) rel.push(`<a href="../${prev[2]}/">→ كتب ${prev[0]}</a>`)
  if (next) rel.push(`<a href="../${next[2]}/">← كتب ${next[0]}</a>`)
  if (['primary-6', 'prep-1', 'prep-2'].includes(slug)) {
    rel.push(`<a href="../prep-3/">🟣 كتب تالتة إعدادي (سنة الشهادة)</a>`)
  }
  if (slug === 'prep-3') {
    rel.push(`<a href="../../guides/bubble-sheet/">✏️ حل البابل شيت صح</a>`)
  }
  for (const subject of subjects) {
    const meta = SUBJECT_META[subject]
    if (meta) rel.push(`<a href="./${meta.slug}/">📖 ${SUBJECT_AR[subject] || subject} ${arLabel}</a>`)
  }
  const related = rel.join('')

  const examHtml =
    slug === 'prep-3'
      ? `<section class="exam">
  <h2>امتحانات تالتة إعدادي: إزاي تحوّل المذاكرة لدرجات</h2>
  <p>سنة الشهادة مش امتحان واحد — هي حوالي ٩ شهور بيتبني فيها الفرق. الطالب اللي بيذاكر صح مش بالضرورة بيحل أسئلة أكتر، هو بيراجع غلطاته أكتر. الخطة دي مبنية على نفس المنهج الرسمي الموجود فوق.</p>
  <ol>
    <li><b>اقرأ الدرس من الكتاب مرة واحدة بس.</b> وبعدها اقفل الكتاب واكتب اللي فهمته في ٣ جمل. اللي مش قادر تكتبه هو اللي هتراجعه، مش الدرس كله.</li>
    <li><b>امتحان بتوقيت كل أسبوع.</b> ٦٠ دقيقة، من غير موبايل، وبعدها صحّح فورًا. التصحيح هو اللي بيعلّم، مش الحل.</li>
    <li><b>دفتر أخطاء واحد.</b> كل غلطة تتكتب بقاعدة الصح جنبها. قبل أي امتحان، راجع الدفتر مش الكتاب.</li>
    <li><b>مراجعة متباعدة.</b> الدرس يتزار بعد يوم، ٣ أيام، أسبوع. كل مرة ٥ دقايق، مش ساعة.</li>
  </ol>
  <p>وابدأ بقياس سريع: <a href="../../quiz/prep-3/" style="color:var(--mint);font-weight:700">اختبار رياضيات تالتة إعدادي في ٦٠ ثانية</a> — ١٠ أسئلة بتقولك مهارتك الحقيقية، وبعدها افتح الكتاب على الصفحة اللي محتاجها.</p>
</section>
<section class="exam" style="margin-top:14px">
  <h2>خطة سنة تالتة إعدادي: حوالي ٩ شهور في ٤ مراحل</h2>
  <p>سنة الشهادة بتتقسم طبيعيًا لأربع مراحل، وكل مرحلة ليها هدف مختلف. ممكن المشكلة إنك بتذاكر كل حاجة بنفس الطريقة في كل مرحلة. (التواريخ مثال تقريبي، راجع جدول مدرستك.)</p>
  <ol>
    <li><b>الترم الأول (سبتمبر–ديسمبر): التأسيس.</b> هدفك تفهم مش تحفظ. لكل درس: اقرأ، اشرح لنفسك بصوت عالي، وحل ٥ مسائل. ابدأ دفتر الأخطاء من أول يوم — مش قبل الامتحان.</li>
    <li><b>امتحانات نصف السنة (يناير): القياس.</b> امتحان واحد بتوقيت حقيقي على كل مادة أساسية. النتيجة هنا مش مهمة لدرجاتك — مهمة لأنها بتقولك المواد اللي محتاجة خطة مختلفة في الترم التاني.</li>
    <li><b>الترم الثاني (فبراير–أبريل): التوسّع + التعويض.</b> نفس أسلوب الترم الأول، بس مع مادة أو اتنين من اللي ظهرت ضعيفة في نصف السنة، بجلسة إضافية أسبوعيًا. متحاولش تعوّض كل حاجة مرة واحدة.</li>
    <li><b>آخر ٦ أسابيع: التثبيت.</b> مفيش دروس جديدة. مراجعة من دفتر الأخطاء + امتحان بتوقيت كل أسبوع + مراجعة متباعدة للدروس القديمة. أي درس مش فاهمه، راجع شرحه بس — مش المنهج كله.</li>
  </ol>
  <p>ولو محتاج تبني الجدول اليومي نفسه: <a href="../../topics/study-plan/" style="color:var(--mint);font-weight:700">طريقة جدول مذاكرة واقعي في ١٠ دقايق</a> · ولو التوتر هو المشكلة: <a href="../../topics/exam-anxiety/" style="color:var(--mint);font-weight:700">خطة التعامل مع قلق الامتحان</a>.</p>
</section>`
      : ''

  const stripLabel = (u) => u.replace(/^(الوحدة|الفصل|Unit|Chapter|Module)[^:]*:\s*/i, '').replace(/^(Unit|Module)\s*\d+\s*/i, '')
  const unitsHtml = `<section class="exam units">
  <h2>كتب الصف ${arLabel} الترم الأول</h2>
  <p>ده ترتيب الوحدات زي ما هو مكتوب في فهرس كل كتاب رسمي للترم الأول في ${arLabel}. لو فهرس كتاب لسه مش موثّق هنكتب اسمه بس.</p>
  ${list
    .map((book) => {
      const units = tocOf(book)
      return `<h3>${titleHtml(book.title)}</h3>${
        units.length ? `<ol dir="auto">${units.map((u) => `<li dir="auto">${esc(u)}</li>`).join('')}</ol>` : '<p>الفهرس قريبًا</p>'
      }`
    })
    .join('')}
</section>`

  const studySubjects = subjects
    .map((subject) => {
      const book = editionOf(subject)
      return { subject, book, units: book ? tocOf(book).slice(0, 3) : [] }
    })
  const studyHtml = `<section class="exam study">
  <h2>اللي هتذاكره في ${arLabel} الترم الأول</h2>
  ${studySubjects
    .map(({ subject, book, units }) => {
      const meta = SUBJECT_META[subject]
      const name = SUBJECT_AR[subject] || subject
      const link = meta ? ` <a href="./${meta.slug}/" style="color:var(--mint);font-weight:700;display:inline-block;min-height:44px;line-height:44px">صفحة ${name} ${arLabel}</a>` : ''
      return `<h3 dir="auto">اللي هتذاكره في ${name}</h3>${
        units.length
          ? `<p>أول ${unitWord(units.length)} في الكتاب ده:</p><p>${titleHtml(book.title)}</p><ol dir="auto">${units.map((u) => `<li dir="auto">${esc(u)}</li>`).join('')}</ol>`
          : '<p>الفهرس قريبًا</p>'
      }${link ? `<p>${link}</p>` : ''}`
    })
    .join('')}
</section>`

  const firstWithToc = studySubjects.find((x) => x.units.length)
  const parentHtml = firstWithToc
    ? `<section class="exam parent-note">
  <h2>ملاحظة لولي الأمر عن وحدات ${arLabel}</h2>
  <p>الفهارس الموثقة للترم الأول في ${arLabel} فيها ${unitTotal} عنوان (وحدات أو فصول) في ${tocSubjects} مواد. أول وحدة في ${SUBJECT_AR[firstWithToc.subject] || firstWithToc.subject} هي «<span dir="auto">${esc(stripLabel(firstWithToc.units[0]))}</span>». قبل ما تفتحوا الكتاب، اقرأوا عناوين الوحدات مع بعض واسأل ابنك أو بنتك: «تتوقع الوحدة دي هتكلمنا عن إيه؟». خليهم يحكوا بكلامهم، وبعدين قارنوا مع الكتاب. الصفحة دي بتعرض عناوين الكتب بس، ومفيش أي بيانات عن الطفل بتتجمع هنا.</p>
</section>`
    : ''

  // Derived from the lesson data, not typed by hand: a grade gets the link exactly
  // when it has at least one published lesson. The hand-written map this replaces
  // had frozen, so primary-4 sat with 30 published lessons and no link to them
  // while grades with 8 lessons had one.
  const WATCH_GRADE = Object.fromEntries(
    [...new Set(VIDEOS.filter((video) => video.youtubeId && !video.unavailable).map((video) => Number(video.grade)))]
      .map((grade) => [GRADE_SLUG[grade], grade])
      .filter(([slug]) => slug)
  )
  const watch = WATCH_GRADE[slug]
    ? `<a href="../../../watch/#grade-${WATCH_GRADE[slug]}">🎬 فيديوهات الصف</a>`
    : ''
  // Derived from the hubs that exist on disk, not typed by hand: the hand-written
  // map this replaces had frozen, so primary-4 sat with five published articles and
  // no link to them. A grade gets the link exactly when its hub page is there.
  const ARTICLES_HUB = Object.fromEntries(
    Object.entries(GRADE_SLUG)
      .map(([num, gradeSlug]) => {
        const hub = Number(num) === 1 ? 'primary-1' : `grade-${num}`
        return fs.existsSync(path.join('public/articles', hub, 'index.html')) ? [gradeSlug, hub] : null
      })
      .filter(Boolean)
  )
  const articles = ARTICLES_HUB[slug]
    ? `<a href="../../../articles/${ARTICLES_HUB[slug]}/">📝 مقالات شرح نفس الصف</a>`
    : ''
  // Study guides exist for two grades only.
  // The term-review page exists for four grades and nothing linked to it.
  const REVIEW_PAGE = { 'primary-1': 'review-t1-primary-1', 'prep-1': 'review-t1-prep-1', 'prep-2': 'review-t1-prep-2', 'prep-3': 'review-t1-prep-3' }
  const review = REVIEW_PAGE[slug]
    ? `<a href="../../../articles/${REVIEW_PAGE[slug]}/">📝 مراجعة الترم الأول في الإنجليزي</a>`
    : ''
  const LEARN_GUIDE = { 'prep-3': 'prep3-english-t1', 'primary-5': 'prim5-english-t1' }
  const learn = LEARN_GUIDE[slug]
    ? `<a href="../../../learn/${LEARN_GUIDE[slug]}/">🎧 شرح تفصيلي بالدليل</a>`
    : ''
  // The blog keeps one written index per grade, and these pages are the "pick your
  // grade" surface the app links to. A grade with no blog page yet gets no link,
  // never a link to a page that is not there.
  const BLOG_GRADE_PAGE = { 'primary-1': 'blog-page_793', 'prep-1': 'blog-page_30', 'prep-2': 'blog-page_142', 'prep-3': 'blog-page' }
  // The grade's Term-1 English playlist, from the map the watch pages already use, so a
  // grade page and a lesson page can never name different playlists (idea 336).
  const playlist = PLAYLIST_GRADE_PAGES.has(slug) && PLAYLIST_T1[GRADE_NUMBER[slug]]
    ? `<a class="grade-playlist" href="https://www.youtube.com/playlist?list=${PLAYLIST_T1[GRADE_NUMBER[slug]]}">▶️ شوف فيديوهات إنجليزي الصف بالترتيب على يوتيوب</a>`
    : ''
  const blog = BLOG_GRADE_PAGE[slug]
    ? `<a href="https://jessica-edu-eg.blogspot.com/p/${BLOG_GRADE_PAGE[slug]}.html">📚 كل دروس الصف مكتوبة على المدونة ←</a>`
    : ''
  const dir = path.join(outRoot, slug)
  fs.mkdirSync(dir, { recursive: true })
  fs.writeFileSync(
    path.join(dir, 'index.html'),
    page(grade, {
      title: `كتب الوزارة ${arLabel} — تحميل PDF رسمي | Jessica`,
      description,
      slug,
      body: { heading, intro, rows, note, nav, watch, articles, learn, review, playlist, blog, slug, gradeLabel: arLabel, about, chips, whyIntro, faqHtml, faqJson, related, examHtml, unitsHtml, studyHtml, parentHtml },
    }),
  )
  console.log(slug, list.length)
}

// A run must not cost a single subject page (see the note at outRoot).
const missing = missingSubjectPages()
if (missing.length) {
  console.error(
    `generate-seo: ${missing.length} subject page(s) are missing after this run — refusing.\n  ` +
      missing.slice(0, 10).join('\n  ') +
      '\nThis script only rewrites the grades index and the nine grade index pages; nothing here deletes a subject page.\n' +
      'Put them back (git checkout -- public/welcome/grades) or rebuild the set with node scripts/generate-subjects.mjs, then run npm run content:grades.',
  )
  process.exit(1)
}
const unlisted = unlistedSubjectPages()
if (unlisted.length) {
  console.error(
    `generate-seo: ${unlisted.length} subject page(s) are on disk but not in scripts/welcome-subject-pages.json — refusing.\n  ` +
      unlisted.slice(0, 10).join('\n  ') +
      '\nThe guard can only protect the pages it lists: run node scripts/update-subject-pages.mjs and commit the updated list.',
  )
  process.exit(1)
}
console.log(`subject pages: all ${SUBJECT_PAGES.length} present and listed`)

// Index page
const cards = Object.entries(LABELS)
  .map(([g, [ar, en, slug]]) => {
    const count = books.filter((book) => book.grade === Number(g) && book.term === 'Term 1').length
    return `<a class="grade" href="./${slug}/">${ar}<small>${count} ${count >= 3 && count <= 10 ? 'كتب' : 'كتاب'}</small></a>`
  })
  .join('')

// The four grades that have a term-review page get one line on the grades index, built
// from the pages that exist on disk so a missing one is never linked (idea 328).
const REVIEW_INDEX = [['primary-1', 'أولى ابتدائي'], ['prep-1', 'أولى إعدادي'], ['prep-2', 'تانية إعدادي'], ['prep-3', 'تالتة إعدادي']]
const reviewIndexLinks = REVIEW_INDEX
  .filter(([slug]) => fs.existsSync(path.join('public', 'articles', `review-t1-${slug === 'primary-1' ? 'primary-1' : slug.replace('prep-', 'prep-')}`, 'index.html')))
  .map(([slug, label]) => `<a href="../../articles/review-t1-${slug}/">${label}</a>`)
const reviewIndexLine = reviewIndexLinks.length
  ? `<p class="term-review">مراجعة الترم الأول في الإنجليزي: ${reviewIndexLinks.join(' · ')}</p>`
  : ''

const gradeCards = Object.entries(LABELS)
  .map(([g, [ar, en, slug]]) => {
    const count = books.filter((book) => book.grade === Number(g) && book.term === 'Term 1').length
    const subjects = [...new Set(books.filter((b) => b.grade === Number(g) && b.term === 'Term 1').map((b) => b.subject))]
    return `<a class="grade" href="./${slug}/"><strong>${ar}</strong><span>${count} ${count >= 3 && count <= 10 ? 'كتب' : 'كتاب'}${subjects.length ? ` · ${subjects.slice(0, 3).map((subject) => SUBJECT_AR[subject] || subject).join(' · ')}` : ''}</span></a>`
  })
  .join('')

const today = new Date().toISOString().slice(0, 10)

fs.mkdirSync(outRoot, { recursive: true })
fs.writeFileSync(
  path.join(outRoot, 'index.html'),
  `<!doctype html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>كتب الوزارة لكل الصفوف — تحميل PDF رسمي | Jessica</title>
<meta name="description" content="روابط رسمية لكتب وزارة التربية والتعليم المصرية من الأول الابتدائي للتالت الإعدادي — ${books.length} كتاب للترم الأول، مع تطبيق Jessica المجاني للمذاكرة بالذكاء الاصطناعي.">
<meta name="robots" content="index,follow,max-image-preview:large">
<link rel="canonical" href="${BASE}/welcome/grades/">
<link rel="alternate" hreflang="ar" href="${BASE}/welcome/grades/">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Jessica">
<meta property="og:locale" content="ar_EG">
<meta property="og:url" content="${BASE}/welcome/grades/">
<meta property="og:title" content="كتب الوزارة لكل الصفوف — Jessica">
<meta property="og:description" content="روابط رسمية لكتب وزارة التربية والتعليم المصرية من الأول الابتدائي للتالت الإعدادي.">
<meta property="og:image" content="${BASE}/og.jpg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="كتب الوزارة لكل الصفوف — تحميل PDF رسمي | Jessica">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="كتب الوزارة لكل الصفوف — Jessica">
<meta name="twitter:description" content="روابط رسمية لكتب وزارة التربية والتعليم المصرية من الأول الابتدائي للتالت الإعدادي.">
<meta name="twitter:image" content="${BASE}/og.jpg">
<link rel="icon" href="../../icons/icon.svg" type="image/svg+xml">
<link rel="stylesheet" href="../style.css">
<style>
.term-review a,a.term-review,.grade-playlist a,a.grade-playlist{display:inline-flex;align-items:center;min-height:44px;padding:11px 8px}

  .grade-hero { padding: 60px 0 20px; text-align: center; }
  .grade-hero h1 { font-size: clamp(30px, 4vw, 46px); margin: 12px 0; }
  .grade-hero p { color: var(--muted); max-width: 680px; margin-inline: auto; line-height: 2; }
  .grades { display: grid; gap: 10px; grid-template-columns: repeat(3, 1fr); margin-top: 22px; }
  .grade { border: 1px solid var(--line); border-radius: 18px; padding: 16px 18px; background: rgba(255,255,255,.03); display: flex; flex-direction: column; gap: 4px; }
  .grade strong { font-size: 15px; }
  .grade span { font-size: 11px; color: var(--muted); }
  .grade:hover { border-color: rgba(46,230,197,.4); }
  .about { margin-top: 34px; color: var(--muted); font-size: 13.5px; line-height: 2; }
  @media (max-width: 860px) { .grades { grid-template-columns: 1fr 1fr; } }
  @media (max-width: 560px) { .grades { grid-template-columns: 1fr; } }
</style>
<script type="application/ld+json">
{"@context":"https://schema.org","@type":"CollectionPage","name":"كتب الوزارة لكل الصفوف","description":"روابط رسمية لكتب وزارة التربية والتعليم المصرية من الأول الابتدائي للتالت الإعدادي.","url":"${BASE}/welcome/grades/","inLanguage":"ar"}
</script>
<script type="application/ld+json">
{"@context":"https://schema.org","@type":"BreadcrumbList","itemListElement":[
  {"@type":"ListItem","position":1,"name":"Jessica","item":"${BASE}/welcome/"},
  {"@type":"ListItem","position":2,"name":"كتب الوزارة","item":"${BASE}/welcome/grades/"}
]}
</script>
</head>
<body>
<div class="bg-glow"></div>
<header><div class="wrap nav"><a class="brand" href="../"><span class="mark">J</span><span>jessica<i>.</i></span></a><a class="btn sm" href="../../">افتح التطبيق</a></div></header>
<main><div class="wrap">
<section class="grade-hero">
  <span class="eyebrow">🇪🇬 ${books.length} كتاب رسمي</span>
  <h1>كتب الوزارة لكل الصفوف</h1>
  <p>من الأول الابتدائي للتالت الإعدادي. اختار صفك، نزّل الكتب الرسمية للترم الأول بروابط مباشرة، واستوردها في Jessica مرة واحدة عشان تذاكر منها أوفلاين.</p>
  <div class="hero-actions" style="justify-content:center">
    <button class="btn ghost" type="button" onclick="navigator.share ? navigator.share({ title: document.title, url: location.href }).catch(function(){}) : window.open('https://wa.me/?text=' + encodeURIComponent(document.title + ' ' + location.href), '_blank')">🔗 شارك الصفحة</button>
  </div>
</section>
<div class="grades">${gradeCards}</div>
${reviewIndexLine}
<section class="about" style="margin-top:34px">
  <h2 style="font-size:20px;margin-bottom:10px">إزاي تختار الكتاب اللي محتاجه؟</h2>
  <p>كل صفحة صف فيها كتب المواد الأساسية للترم الأول، وكل كتاب ليه صفحة رسمية على سيرفر الوزارة. الطريقة الأسرع:</p>
  <ol style="margin:12px 0 12px;padding-inline-start:20px;display:grid;gap:8px">
    <li><b>حدد الصف والترم.</b> لو مش متأكد من الترم، اسأل المدرس — الكتالوج هنا للترم الأول وبيتحدّث مع بداية كل ترم.</li>
    <li><b>نزّل مادة واحدة الأول.</b> مش لازم تنزّل ٨ كتب مرة واحدة. ابدأ بالمادة اللي عليها امتحان قريب.</li>
    <li><b>استورد الكتاب في التطبيق مرة واحدة.</b> بعد كده القراءة والبحث والشرح بيشتغلوا أوفلاين من غير إنترنت.</li>
  </ol>
  <p>ولو مادة مش موجودة في الكتالوج، تقدر تستورد أي PDF من جهازك — التطبيق بيفهرسه وبيولّد أسئلة منه بنفس طريقة الكتب الرسمية.</p>
</section>
<p class="about">كل الكتب منشورة على سيرفر وزارة التربية والتعليم الرسمي، وحقوق الطبع محفوظة للوزارة. التطبيق نفسه مجاني وبدون حساب، وبيشتغل على الموبايل والتابلت والكمبيوتر، ويقدر يقرا أي PDF تستورده من جهازك لو مادتك مش موجودة في الكتالوج.</p>
</div></main>
<footer><div class="wrap foot"><span>© Jessica — صُنع في مصر 🇪🇬</span><span><a href="../">الرئيسية</a> · <a href="../sitemap/">خريطة الموقع</a> · <a href="${BASE}/welcome/faq/">أسئلة الأهل</a> · <a href="../topics/">مواضيع المذاكرة</a> · <a href="../install/">التثبيت</a> · <a href="../../">التطبيق</a></span></div></footer>
</body>
</html>`,
)

const urls = [
  { loc: `${BASE}/welcome/`, file: 'public/welcome/index.html', freq: 'weekly', priority: '1.0' },
  { loc: `${BASE}/welcome/en/`, file: 'public/welcome/en/index.html', freq: 'weekly', priority: '0.9' },
  { loc: `${BASE}/welcome/grades/`, file: 'public/welcome/grades/index.html', freq: 'weekly', priority: '0.9' },
  ...Object.values(LABELS).map(([, , slug]) => ({
    loc: `${BASE}/welcome/grades/${slug}/`,
    file: `public/welcome/grades/${slug}/index.html`,
    freq: 'monthly',
    priority: '0.8',
  })),
  { loc: `${BASE}/welcome/guides/`, file: 'public/welcome/guides/index.html', freq: 'monthly', priority: '0.8' },
  ...['study-method', 'exam-week', 'bubble-sheet', 'free-gemini-key'].map((slug) => ({
    loc: `${BASE}/welcome/guides/${slug}/`,
    file: `public/welcome/guides/${slug}/index.html`,
    freq: 'monthly',
    priority: '0.7',
  })),
  { loc: `${BASE}/welcome/quiz/`, file: 'public/welcome/quiz/index.html', freq: 'weekly', priority: '0.9' },
  { loc: `${BASE}/welcome/faq/`, file: 'public/welcome/faq/index.html', freq: 'monthly', priority: '0.8' },
  { loc: `${BASE}/sitemap/`, file: 'public/sitemap/index.html', freq: 'monthly', priority: '0.5' },
  { loc: `${BASE}/welcome/en/faq/`, file: 'public/welcome/en/faq/index.html', freq: 'monthly', priority: '0.8' },
  { loc: `${BASE}/welcome/install/`, file: 'public/welcome/install/index.html', freq: 'monthly', priority: '0.8' },
  { loc: `${BASE}/welcome/bank/`, file: 'public/welcome/bank/index.html', freq: 'monthly', priority: '0.9' },
  { loc: `${BASE}/welcome/focus/`, file: 'public/welcome/focus/index.html', freq: 'monthly', priority: '0.9' },
  { loc: `${BASE}/welcome/en/bank/`, file: 'public/welcome/en/bank/index.html', freq: 'monthly', priority: '0.8' },
  { loc: `${BASE}/welcome/en/focus/`, file: 'public/welcome/en/focus/index.html', freq: 'monthly', priority: '0.8' },
  { loc: `${BASE}/welcome/en/install/`, file: 'public/welcome/en/install/index.html', freq: 'monthly', priority: '0.8' },
  { loc: `${BASE}/welcome/en/quiz/`, file: 'public/welcome/en/quiz/index.html', freq: 'weekly', priority: '0.8' },
  { loc: `${BASE}/welcome/en/topics/`, file: 'public/welcome/en/topics/index.html', freq: 'monthly', priority: '0.8' },
  ...['parents', 'study-plan', 'exam-anxiety', 'homework', 'memorization', 'monthly-tests'].map((slug) => ({
    loc: `${BASE}/welcome/en/topics/${slug}/`,
    file: `public/welcome/en/topics/${slug}/index.html`,
    freq: 'monthly',
    priority: '0.7',
  })),
  { loc: `${BASE}/welcome/features/`, file: 'public/welcome/features/index.html', freq: 'monthly', priority: '0.8' },
  { loc: `${BASE}/welcome/en/features/`, file: 'public/welcome/en/features/index.html', freq: 'monthly', priority: '0.7' },
  ...FEATURES.map((feature) => ({
    loc: `${BASE}/welcome/features/${feature.slug}/`,
    file: `public/welcome/features/${feature.slug}/index.html`,
    freq: 'monthly',
    priority: '0.8',
  })),
  ...FEATURES.map((feature) => ({
    loc: `${BASE}/welcome/en/features/${feature.slug}/`,
    file: `public/welcome/en/features/${feature.slug}/index.html`,
    freq: 'monthly',
    priority: '0.7',
  })),
  { loc: `${BASE}/welcome/sitemap/`, file: 'public/welcome/sitemap/index.html', freq: 'weekly', priority: '0.7' },
  { loc: `${BASE}/welcome/en/sitemap/`, file: 'public/welcome/en/sitemap/index.html', freq: 'weekly', priority: '0.6' },
  { loc: `${BASE}/welcome/topics/`, file: 'public/welcome/topics/index.html', freq: 'weekly', priority: '0.9' },
  ...['study-plan', 'homework', 'parents', 'math', 'exam-anxiety', 'memorization', 'english', 'monthly-tests', 'focus', 'science', 'arabic', 'primary-kid', 'midyear', 'word-problems', 'study-notes'].map((slug) => ({
    loc: `${BASE}/welcome/topics/${slug}/`,
    file: `public/welcome/topics/${slug}/index.html`,
    freq: 'monthly',
    priority: '0.8',
  })),
  ...Object.values(LABELS).map(([, , slug]) => ({
    loc: `${BASE}/welcome/quiz/${slug}/`,
    file: `public/welcome/quiz/${slug}/index.html`,
    freq: 'weekly',
    priority: '0.8',
  })),
  ...(() => {
    const out = []
    const combos = new Map()
    for (const b of books.filter((x) => x.term === 'Term 1')) {
      const key = `${b.grade}|${b.subject}`
      if (!combos.has(key)) combos.set(key, b)
    }
    out.push({ loc: `${BASE}/welcome/en/grades/`, file: 'public/welcome/en/grades/index.html', freq: 'monthly', priority: '0.7' })
    for (const [gradeKey, [, , gSlug]] of Object.entries(LABELS)) {
      out.push({ loc: `${BASE}/welcome/en/grades/${gSlug}/`, file: `public/welcome/en/grades/${gSlug}/index.html`, freq: 'monthly', priority: '0.7' })
      for (const key of combos.keys()) {
        const [g, subject] = key.split('|')
        const meta = SUBJECT_META[subject]
        if (Number(g) === Number(gradeKey) && meta) {
          out.push({ loc: `${BASE}/welcome/grades/${gSlug}/${meta.slug}/`, file: `public/welcome/grades/${gSlug}/${meta.slug}/index.html`, freq: 'monthly', priority: '0.8' })
          out.push({ loc: `${BASE}/welcome/en/grades/${gSlug}/${meta.slug}/`, file: `public/welcome/en/grades/${gSlug}/${meta.slug}/index.html`, freq: 'monthly', priority: '0.7' })
        }
      }
    }
    out.push({ loc: `${BASE}/welcome/guides/ministry-books-download/`, file: 'public/welcome/guides/ministry-books-download/index.html', freq: 'monthly', priority: '0.7' })
    out.push({ loc: `${BASE}/welcome/en/guides/download-ministry-books/`, file: 'public/welcome/en/guides/download-ministry-books/index.html', freq: 'monthly', priority: '0.6' })
    out.push({ loc: `${BASE}/welcome/monthly/`, file: 'public/welcome/monthly/index.html', freq: 'weekly', priority: '0.8' })
    out.push({ loc: `${BASE}/welcome/en/monthly/`, file: 'public/welcome/en/monthly/index.html', freq: 'weekly', priority: '0.7' })
    for (const [, [, , gSlug]] of Object.entries(LABELS)) {
      out.push({ loc: `${BASE}/welcome/monthly/${gSlug}/`, file: `public/welcome/monthly/${gSlug}/index.html`, freq: 'weekly', priority: '0.8' })
      out.push({ loc: `${BASE}/welcome/en/monthly/${gSlug}/`, file: `public/welcome/en/monthly/${gSlug}/index.html`, freq: 'weekly', priority: '0.7' })
    }
    for (const seasonalSlug of ['exam-schedule-2027', 'december-revision', 'prep-3-model-exams', 'study-plan-term1']) {
      out.push({ loc: `${BASE}/welcome/guides/${seasonalSlug}/`, file: `public/welcome/guides/${seasonalSlug}/index.html`, freq: 'monthly', priority: '0.8' })
      out.push({ loc: `${BASE}/welcome/en/guides/${seasonalSlug}/`, file: `public/welcome/en/guides/${seasonalSlug}/index.html`, freq: 'monthly', priority: '0.7' })
    }
    return out
  })(),
  ...(() => {
    const dir = 'public/articles'
    if (!fs.existsSync(dir)) return []
    const hub = fs.existsSync(`${dir}/index.html`)
      ? [{ loc: `${BASE}/articles/`, file: `${dir}/index.html`, freq: 'weekly', priority: '0.8' }]
      : []
    return hub.concat(fs
      .readdirSync(dir, { withFileTypes: true })
      .filter((d) => d.isDirectory() && fs.existsSync(`${dir}/${d.name}/index.html`))
      .sort((a, b) => a.name.localeCompare(b.name))
      .map((d) => ({
        loc: `${BASE}/articles/${d.name}/`,
        file: `${dir}/${d.name}/index.html`,
        // Real content change: the lesson's data file (or build_p1.py for
        // Primary 1 lessons, whose content is inline there), not the generated
        // html, which bulk rebuilds touch without changing content.
        source: fs.existsSync(`scripts/articles/data/${d.name}.json`)
          ? `scripts/articles/data/${d.name}.json`
          : d.name.startsWith('p1-') ? 'scripts/articles/build_p1.py' : null,
        freq: 'monthly',
        priority: '0.8',
      })))
  })(),
  ...(() => {
    const dir = 'public/learn'
    if (!fs.existsSync(`${dir}/index.html`)) return []
    return [
      { loc: `${BASE}/learn/`, file: `${dir}/index.html`, freq: 'monthly', priority: '0.8' },
      ...fs
        .readdirSync(dir, { withFileTypes: true })
        .filter((d) => d.isDirectory() && fs.existsSync(`${dir}/${d.name}/index.html`))
        .sort((a, b) => a.name.localeCompare(b.name))
        .map((d) => ({
          loc: `${BASE}/learn/${d.name}/`,
          file: `${dir}/${d.name}/index.html`,
          freq: 'monthly',
          priority: '0.7',
        })),
    ]
  })(),
  { loc: `${BASE}/birthday/`, file: 'public/birthday/index.html', freq: 'monthly', priority: '0.7' },
  { loc: `${BASE}/`, file: 'index.html', freq: 'weekly', priority: '0.7' },
]

/** Last commit date of a file (YYYY-MM-DD), or null outside a git checkout. */
function gitDate(file) {
  try {
    const out = execSync(`git log -1 --format=%cs -- "${file}"`, { encoding: 'utf8' }).trim()
    return /^\d{4}-\d{2}-\d{2}$/.test(out) ? out : null
  } catch {
    return null
  }
}

/**
 * Real last-modified date per page. A content source (article data JSON,
 * build_p1.py, or the generator that writes a generated page) wins over the
 * generated html: its dateModified field first, then its newest commit date.
 * Google uses lastmod only when it is consistently and verifiably accurate, so
 * a bulk rebuild must not bump every date - and a page with no real content
 * date gets no lastmod at all rather than today's build date.
 */
function newestGitDate(files) {
  let best = null
  for (const file of files) {
    const d = gitDate(file)
    if (d && (!best || d > best)) best = d
  }
  return best
}

function lastModified(file, sources) {
  for (const source of sources) {
    try {
      const dm = JSON.parse(fs.readFileSync(source, 'utf8')).dateModified
      if (dm && /^\d{4}-\d{2}-\d{2}$/.test(dm)) return dm
    } catch {}
  }
  return newestGitDate(sources) || gitDate(file) || null
}

// A generated page has no git history of its own: its content date is the date
// its inputs last changed. Each family names the generator (and data file) that
// writes it, so a bulk rebuild moves nothing and a real edit moves one family.
const GENERATOR_SOURCES = [
  [/^\/welcome\/(en\/)?grades\//, ['scripts/generate-subjects.mjs', 'scripts/subjects-data.mjs']],
  [/^\/welcome\/(en\/)?guides\/(?!download-ministry-books\/)/, ['scripts/generate-guides.mjs', 'scripts/generate-seasonal.mjs']],
  [/^\/welcome\/(en\/)?quiz\//, ['scripts/generate-quiz.mjs']],
  [/^\/welcome\/(en\/)?faq\//, ['scripts/generate-faq.mjs']],
  [/^\/welcome\/(en\/)?install\//, ['scripts/generate-install.mjs']],
  [/^\/welcome\/(en\/)?(bank|focus)\//, ['scripts/generate-seo.mjs']],
  [/^\/welcome\/en\/topics\//, ['scripts/generate-topics-en.mjs']],
  [/^\/welcome\/topics\//, ['scripts/generate-topics.mjs']],
  [/^\/welcome\/(en\/)?features\//, ['scripts/generate-features.mjs', 'scripts/features-data.mjs']],
  [/^\/welcome\/(en\/)?sitemap\//, ['scripts/generate-html-sitemap.mjs']],
  [/^\/welcome\/(en\/)?monthly\//, ['scripts/generate-seasonal.mjs']],
  [/^\/welcome\/en\/guides\/download-ministry-books\//, ['scripts/generate-seo.mjs', 'scripts/generate-subjects.mjs']],
]
function generatorSources(loc) {
  const path = loc.startsWith(BASE) ? loc.slice(BASE.length) : loc
  for (const [pattern, files] of GENERATOR_SOURCES) if (pattern.test(path)) return files
  return []
}

for (const url of urls) {
  const sources = url.source ? [url.source] : generatorSources(url.loc)
  url.lastmod = lastModified(url.file, sources)
}
// One child sitemap per page family; /sitemap.xml is only the index over them.
const block = (url) => `<url>
  <loc>${url.loc}</loc>${url.lastmod ? `\n  <lastmod>${url.lastmod}</lastmod>` : ''}
  <changefreq>${url.freq}</changefreq>
  <priority>${url.priority}</priority>
</url>`
const isArticle = (url) => /\/articles\//.test(url.loc)
fs.writeFileSync(SITEMAP_PAGES, urlsetDocument(urls.filter((u) => !isArticle(u)).map(block)))
fs.writeFileSync(SITEMAP_ARTICLES, urlsetDocument(urls.filter(isArticle).map(block)))
// The watch child is written by generate-watch.mjs, which owns the video entries.
const children = writeSitemapIndex()
console.log(`index + sitemap done (${children} child sitemap(s))`)
