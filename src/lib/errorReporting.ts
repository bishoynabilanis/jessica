import { useApp } from '@/store/useApp'
import { ERROR_ENDPOINT } from '@/data/support'

const LAST_SENT_KEY = 'jessica-last-error-sent'
const SEEN_KEY = 'jessica-seen-errors'

/**
 * Crash reports are switched off in this build: nothing leaves the device.
 *
 * The endpoint is a public topic anyone can write to, and the app is used by
 * children, so sending errors is not a decision this build should make on its
 * own. Errors are still kept locally (see ErrorBoundary and rememberCrash) and
 * the "send a report" button still opens the feedback form the person chooses
 * to use. Turning this back on needs a reviewed privacy decision first.
 */
const NETWORK_REPORTS_ENABLED = false

function hash(text: string) {
  let result = 0
  for (let index = 0; index < text.length; index += 1) {
    result = (result * 31 + text.charCodeAt(index)) >>> 0
  }
  return result.toString(36)
}

function shouldSend(message: string) {
  if (typeof window === 'undefined') return false
  const settings = useApp.getState().settings
  // Opt-out (Settings > Privacy) is respected.
  if (settings.shareErrors === false) return false
  try {
    const last = Number(localStorage.getItem(LAST_SENT_KEY) || 0)
    if (Date.now() - last < 5 * 60 * 1000) return false
    const seen = JSON.parse(localStorage.getItem(SEEN_KEY) || '{}') as Record<string, number>
    const key = hash(message)
    if (seen[key] && Date.now() - seen[key] < 6 * 60 * 60 * 1000) return false
    const fresh: Record<string, number> = { [key]: Date.now() }
    for (const [item, at] of Object.entries(seen)) {
      if (Date.now() - at < 24 * 60 * 60 * 1000) fresh[item] = at
    }
    localStorage.setItem(SEEN_KEY, JSON.stringify(fresh))
    localStorage.setItem(LAST_SENT_KEY, String(Date.now()))
    return true
  } catch {
    // If the browser will not let us remember the choice or the rate limit, stay quiet.
    return false
  }
}

/** Sends a small, anonymous crash report. Never includes keys, names or book content. */
export async function reportError(input: { message: string; stack?: string; source?: string }) {
  if (!NETWORK_REPORTS_ENABLED) return
  if (!input.message || !shouldSend(input.message)) return
  const settings = useApp.getState().settings
  const page = typeof location !== 'undefined' ? location.hash.replace(/^#\/?/, '').split('?')[0] || 'home' : 'unknown'
  const body = [
    `Message: ${input.message.slice(0, 300)}`,
    `Source: ${input.source || 'app'}`,
    `Page: ${page}`,
    `Language: ${settings.language} · Grade: ${settings.gradeLevel} · Provider: ${settings.aiProvider}`,
    `Online: ${typeof navigator !== 'undefined' ? navigator.onLine : 'unknown'}`,
    `Device: ${typeof navigator !== 'undefined' ? navigator.userAgent.slice(0, 180) : 'unknown'}`,
    input.stack ? `Stack: ${input.stack.slice(0, 900)}` : '',
    `At: ${new Date().toISOString()}`,
  ]
    .filter(Boolean)
    .join('\n')

  try {
    await fetch(ERROR_ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'text/plain',
        Title: 'Jessica error',
        Tags: 'bug',
      },
      body,
      keepalive: true,
    })
  } catch {
    /* never block the app */
  }
}
