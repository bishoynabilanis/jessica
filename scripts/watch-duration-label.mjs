// How a lesson's length is written on /watch/. One home for the wording, so the
// generator and the guard that checks it cannot drift apart.
//
// Arabic-Indic digits, Egyptian plural forms. One and two carry the number in the
// word itself, so they take no digit: «دقيقة واحدة», «دقيقتين» - never «٢ دقايق».
const AR_INDIC = '٠١٢٣٤٥٦٧٨٩'

export function arabicNumber(n) {
  return String(n).replace(/\d/g, (d) => AR_INDIC[Number(d)])
}

export function durationLabel(sec) {
  const minutes = Math.max(1, Math.round(sec / 60))
  if (minutes === 1) return 'دقيقة واحدة'
  if (minutes === 2) return 'دقيقتين'
  return `${arabicNumber(minutes)} ${minutes <= 10 ? 'دقايق' : 'دقيقة'}`
}

export function durationBadge(video) {
  return Number.isInteger(video.durationSec) ? `<span class="dur">${durationLabel(video.durationSec)}</span> ` : ''
}
