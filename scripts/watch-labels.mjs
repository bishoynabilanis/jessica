/**
 * The phrase a lesson page uses for its place in the book: «الوحدة N» for a
 * numbered unit lesson, «مراجعة N» for a review lesson. A review has no unit
 * number, so it must never reach the page as «الوحدة null».
 */
export function unitLabel(video) {
  if (video.review !== undefined && video.review !== null) {
    if (!Number.isInteger(video.review) || video.review < 1) {
      throw new Error(`watch-labels: invalid review number ${JSON.stringify(video.review)} for ${video.id}`)
    }
    return `مراجعة ${video.review}`
  }
  if (!Number.isInteger(video.unit)) {
    throw new Error(`watch-labels: ${video.id} needs a unit number or a review number`)
  }
  return `الوحدة ${video.unit}`
}

/**
 * A review heading already says «مراجعة N», so the lesson title must not say it
 * again. Data may carry "مراجعة 1 - الدرس الأول"; the heading shows "الدرس الأول".
 */
export function lessonTitle(video) {
  const title = String(video.titleAr ?? '')
  if (video.review === undefined || video.review === null) return title
  const strip = new RegExp(`^\\s*مراجعة\\s*${video.review}\\s*(?:[-–—:،]\\s*)?`)
  return title.replace(strip, '').trim() || title
}
