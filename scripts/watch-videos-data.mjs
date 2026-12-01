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
  // {
  //   id: 'p1-t1-u1-l1',
  //   youtubeId: 'XXXXXXXXXXX',
  //   grade: 1,
  //   unit: 1,
  //   lesson: 1,
  //   titleAr: 'التحية والتعارف',
  //   summaryAr: '...',
  //   uploadDate: '2026-12-02T10:10:00+04:00',
  // },
]
