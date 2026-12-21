/**
 * Playlist links for the watch pages.
 *
 * The channel keeps one playlist per grade and term, and science grade 4 also has
 * a language-split pair. Every id below was checked on the channel's own playlist
 * page (the title names the grade, the subject and the term) and matched against
 * the site: the playlist holds at least one lesson this site lists for the same
 * grade whose video is publicly playable.
 *
 * The lookup is keyed by term AND grade, never by grade alone: a Term 2 page must
 * get no link rather than silently point at a Term 1 playlist. Only Term 1
 * playlists have been verified, so only Term 1 has entries.
 */

// Languages-track science is published twice per lesson and the channel keeps one
// playlist per language, so a lesson page links the playlist of its own language:
// the Arabic cut (or a legacy row with no suffix) takes the Arabic playlist, the
// -en cut takes the English one. Verified from the playlist pages on 2026-12-20:
// PLe9jUk6uY4-8 «ساينس | رابعة ابتدائي – الترم الأول | شرح عربي» and
// PLX-qwlGhdSoU «… | شرح إنجليزي», 19 videos each, both holding this grade's
// lessons.
const SCIENCE_PLAYLISTS = {
  // Only Grade 4 has the language-split pair today; another grade gets a link
  // here once its own pair is verified, not before.
  4: {
    ar: { id: 'PLe9jUk6uY4-8', label: 'شوف دروس الساينس كلها (شرح عربي) في قائمة تشغيل على يوتيوب' },
    en: { id: 'PLX-qwlGhdSoU', label: 'شوف دروس الساينس كلها (شرح إنجليزي) في قائمة تشغيل على يوتيوب' },
  },
}

// One English playlist per grade, Term 1 only. Grades without a verified match
// stay out - primary 3 has no English rows on the site at all.
const ENGLISH_PLAYLISTS_T1 = {
  1: 'PLKYHqy_O6Fec',
  2: 'PLQNL6YJGQA3E',
  4: 'PLDr_BZxgR87k',
  5: 'PLJ1IQEEmFiAs',
  7: 'PLDitHcU_pxM8',
  8: 'PLXh4QGCgOKRg',
  9: 'PLQoz2Xo64mu4',
}

/** The term a lesson id belongs to, from its `-t1-`/`-t2-` segment; null when it has none. */
export function termOf(id) {
  const match = /-t([0-9]+)-/.exec(String(id))
  return match ? match[1] : null
}

/**
 * The playlist a page should link, or null when none is verified for its term,
 * grade and subject. `gradeAr` is the Arabic grade name used in the English label.
 */
export function playlistLink(video, gradeAr = '') {
  const grade = Number(video.grade)
  const term = termOf(video.id)
  if (String(video.subject) === 'english') {
    if (term !== '1') return null
    const id = ENGLISH_PLAYLISTS_T1[grade]
    if (!id) return null
    return { url: `https://www.youtube.com/playlist?list=${id}`, label: `شوف قائمة تشغيل إنجليزي الصف ${gradeAr} على يوتيوب` }
  }
  const byLang = SCIENCE_PLAYLISTS[grade]
  if (String(video.subject) !== 'science' || !byLang) return null
  if (term !== '1') return null
  const pick = byLang[/-en$/.test(video.id) ? 'en' : 'ar']
  return { url: `https://www.youtube.com/playlist?list=${pick.id}`, label: pick.label }
}
