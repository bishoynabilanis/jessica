/**
 * One entry per published YouTube lesson video. Adding a video = adding one
 * entry here, then `npm run content` regenerates the /watch/ pages and the
 * video entries in public/sitemap.xml.
 *
 * A page must only be added after its video is PUBLIC on YouTube (the
 * uploader supplies youtubeId, titleAr and uploadDate right after publish).
 *
 * Fields:
 *   id          lesson id, matches public/grammar/<id>.mp4 (e.g. "p1-t1-u1-l1")
 *   youtubeId   the public YouTube video id
 *   grade       1-6 primary, 7-9 preparatory
 *   unit        unit number
 *   lesson      lesson number
 *   titleAr     Arabic lesson title
 *   summaryAr   full Arabic summary (page body + video:description); the
 *               <=155-char meta description is derived from it on a word break
 *   uploadDate  ISO 8601 with timezone, e.g. "2026-12-02T10:10:00+04:00"
 *   durationSec optional fallback; normally read from public/grammar/<id>.mp4
 *
 * Order in this array is the lesson order: prev/next links follow it.
 */
export const VIDEOS = [
  {
    id: "p1-t1-u1-l1",
    youtubeId: "LbBmIQUTChI",
    grade: 1,
    unit: 1,
    lesson: 1,
    titleAr: "التحية والتعارف",
    summaryAr: "لما نقابل حد نقول Hello. ولما نمشي نقول Goodbye. ولو عايزين نعرف اسمه نسأل What's your name؟ ونرد My name is Maya، ونحط اسمنا مكان مايا.",
    uploadDate: "2026-12-01T23:05:21+00:00",
  },
  {
    id: "p1-t1-u1-l3",
    youtubeId: "iFSsxZw9ZnA",
    grade: 1,
    unit: 1,
    lesson: 3,
    titleAr: "حواليّا في الفصل",
    summaryAr: "في الفصل فيه حاجات كتير بنسميها بالإنجليزي. والمدرس ممكن يقولنا Stand up أو Sit down، فنقوم أو نقعد.",
    uploadDate: "2026-12-01T23:09:09+00:00",
  },
  {
    id: "p1-t1-u2-l1",
    youtubeId: "jAUwEbWdQcI",
    grade: 1,
    unit: 2,
    lesson: 1,
    titleAr: "في الجنينة",
    summaryAr: "لما نشوف حاجة نقول I can see a bird يعني أنا شايف عصفور. ولو سألونا What's this؟ نرد This is a butterfly. ولو عايزين نقول لونها نقول The grass is green.",
    uploadDate: "2026-12-01T23:10:32+00:00",
  },
  {
    id: "p1-t1-u2-l3",
    youtubeId: "pT1qK39vS3Y",
    grade: 1,
    unit: 2,
    lesson: 3,
    titleAr: "الأشكال والألوان",
    summaryAr: "بنسأل What shape is this؟ يعني ده شكل إيه؟ ونرد This is a circle. وبنسأل What color is the square؟ ونرد The square is blue.",
    uploadDate: "2026-12-01T23:12:00+00:00",
  },
  {
    id: "p1-t1-u3-l1",
    youtubeId: "U0CkFqoqTuU",
    grade: 1,
    unit: 3,
    lesson: 1,
    titleAr: "مين في عيلتي؟",
    summaryAr: "لما نشوف صورة ونسأل Who's this؟ يعني ده مين؟ نرد This is my father. ونغيّر الكلمة حسب الشخص اللي في الصورة.",
    uploadDate: "2026-12-01T23:14:15+00:00",
  },
  {
    id: "p1-t1-u3-l3",
    youtubeId: "xupg1JbBi6A",
    grade: 1,
    unit: 3,
    lesson: 3,
    titleAr: "الأرقام من 1 لـ 5",
    summaryAr: "بنسأل How many books are there؟ يعني فيه كام كتاب؟ ولو واحد بس نقول There is 1 butterfly. ولو أكتر من واحد نقول There are 4 books. وممكن نقول I have 2 sisters يعني عندي أختين.",
    uploadDate: "2026-12-01T23:15:57+00:00",
  },
  {
    id: "p1-t1-u4-l1",
    youtubeId: "EPdnqldUms0",
    grade: 1,
    unit: 4,
    lesson: 1,
    titleAr: "من الراس للرجلين",
    summaryAr: "لما نعدّ أجزاء جسمنا نقول I have 2 eyes يعني عندي عينين. ولو حاجة واحدة نقول I have 1 nose يعني عندي مناخير واحدة.",
    uploadDate: "2026-12-01T23:17:11+00:00",
  },
  {
    id: "p1-t1-u4-l3",
    youtubeId: "rNhAj6lC_-s",
    grade: 1,
    unit: 4,
    lesson: 3,
    titleAr: "حواسّي الخمسة",
    summaryAr: "بنستخدم حواسّنا كل يوم. بنقول I can see with my eyes يعني بشوف بعينيا. وI can hear with my ears يعني بسمع بودني.",
    uploadDate: "2026-12-01T23:18:22+00:00",
  },
  {
    id: "p1-t1-u5-l1",
    youtubeId: "7AWbM3N9e_Y",
    grade: 1,
    unit: 5,
    lesson: 1,
    titleAr: "أهلاً في المزرعة",
    summaryAr: "لما نشوف حيوان نقول Look at the cow! يعني بصّ على البقرة. وبنوصفه بكلمة big يعني كبير، أو small يعني صغير، زي The cow is big.",
    uploadDate: "2026-12-01T23:19:38+00:00",
  },
]
