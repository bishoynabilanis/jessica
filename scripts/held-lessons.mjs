/**
 * Lessons that must not be promoted anywhere new on the site yet.
 *
 * Evidence (2026-12-19): every entry below belongs to the Prep 2 English set and
 * answers 403 on YouTube's own oEmbed endpoint while its i.ytimg.com thumbnail is
 * 404. That is status-level evidence that the video is not publicly playable; the
 * player itself was confirmed on one entry only (pr2-t1-u2-l1, "This video is
 * private"). The remaining entries are treated as held, not diagnosed.
 *
 * Rule: a held lesson is never added to a new surface (the subject-page lesson
 * disclosure). Existing pages are untouched: this list must not hide a lesson that
 * is already published, and it must not change visibility on YouTube.
 * Full list with statuses: jessica-pr2-embed-evidence.tsv.
 */
// Released 2026-12-21: pr2-t1-u2-l3 got a new, publicly playable video
// (a2EdUJXxcr8, channel RSS 2026-12-21T00:28:41Z) and left this list; the old
// yICraYIXiGQ answers 403 on oEmbed and is no longer referenced anywhere.
// Released 2026-12-21: pr2-t1-u2-l1 got a new, publicly playable video
// (0TbMc7q3lFI, channel RSS 2026-12-20T21:55:59Z) and left this list; the old
// private 2Fa_pN5VVlk is no longer referenced anywhere.
// Released 2026-12-21: pr2-t1-u2-l4 got a new, publicly playable video
// (ERfi8k2o8TM, channel RSS 2026-12-21T03:58:58Z, oEmbed 200) and left this
// list; the old dUvAtccFxb4 is no longer referenced anywhere.
// Released 2026-12-21: pr2-t1-u3-l3..l6 each got a new, publicly playable video
// (hIgLHzjDj_0, -QaHaohL9PI, DZs3zLFPcyI, 8jo5gdoENZ0; oEmbed 200, player
// response OK, isUnlisted false, uploaded 2026-12-05) and left this list; the old
// K78q2pQTbWo, iZjn5Prp31s, ULH5VRZnPgQ and 5qIhg06bt3Q are no longer referenced
// anywhere.
// Released 2026-12-22: pr2-t1-u4-l1 got a new, publicly playable video
// (RqEFGFK3ODw, channel RSS 2026-12-22T03:17:07Z, oEmbed 200, player response
// OK) and left this list; the old rJxpWpeypNI is no longer referenced anywhere.
// Released 2026-12-22: pr2-t1-u4-l2 got a new, publicly playable video
// (ZLKOIDeZw3o, channel RSS 2026-12-22T04:34:07Z, oEmbed 200, player response
// OK, isUnlisted false, 15:09) and left this list; the old E-u1i_fCDH4 is no
// longer referenced anywhere.
export const HELD_LESSONS = new Set([
  'pr2-t1-u4-l3', // 03JjWp4Dxug
  'pr2-t1-u4-l4', // uo6463PAOTs
  'pr2-t1-u4-l5', // QsVbjPqVQfI
  'pr2-t1-u4-l6', // 2h-n-d4L-LE
  'pr2-t1-u5-l2', // l4X4qQELjNY
  'pr2-t1-u5-l3', // V93Q-kpmGEM
  'pr2-t1-u5-l4', // SS6hKqXbHmg
  'pr2-t1-u5-l5', // InP94P-rWjQ
  'pr2-t1-u5-l6', // oZ_8o8tnFzg
  'pr2-t1-u6-l3', // ZP2zZLQkInc
  'pr2-t1-u6-l4', // eiqx4O8_uL8
  'pr2-t1-u6-l5', // fxQgdbMGM6I
  'pr2-t1-u6-l6', // BRmW2Xsz-ig
])
