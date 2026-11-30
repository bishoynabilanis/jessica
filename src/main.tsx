import './lib/polyfills'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/plus-jakarta-sans'
import '@fontsource/cairo/400.css'
import '@fontsource/cairo/600.css'
import '@fontsource/cairo/700.css'
import '@fontsource/cairo/800.css'
import '@fontsource/atkinson-hyperlegible/400.css'
import '@fontsource/atkinson-hyperlegible/700.css'
import './index.css'
import App from './App'
import { I18nProvider, loadLanguage } from './i18n'
import type { UiLanguage } from './types'
import { ErrorBoundary } from './components/ErrorBoundary'

// A lazy chunk can fail to load after the retries (transient 503, flaky
// network). Reload once; the timestamp cap stops a reload loop.
window.addEventListener('vite:preloadError', (event) => {
  try {
    const key = 'jessica-chunk-reload-at'
    const last = Number(sessionStorage.getItem(key) || 0)
    if (Date.now() - last < 60_000) return
    sessionStorage.setItem(key, String(Date.now()))
    event.preventDefault()
    window.location.reload()
  } catch {
    // storage blocked: let the error boundary handle it
  }
})

function savedLanguage(): UiLanguage | undefined {
  try {
    const raw = localStorage.getItem('jessica-profile-v1')
    const parsed = raw ? JSON.parse(raw) : null
    return parsed?.state?.settings?.language as UiLanguage | undefined
  } catch {
    return undefined
  }
}

function start() {
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <ErrorBoundary>
        <I18nProvider>
          <App />
        </I18nProvider>
      </ErrorBoundary>
    </StrictMode>,
  )
}

// The update flow reloads with ?v=<deploy> to bypass a stale HTML cache. The
// query has done its job by now, so keep the address bar clean.
try {
  const url = new URL(window.location.href)
  if (url.searchParams.has('v')) {
    url.searchParams.delete('v')
    window.history.replaceState(null, '', `${url.pathname}${url.search}${url.hash}`)
  }
} catch {
  /* an odd URL is not worth blocking boot */
}

const language = savedLanguage()
if (language && language !== 'en' && language !== 'ar') {
  // Load the locale pack before the first paint so the UI never flashes English.
  loadLanguage(language).finally(start)
} else {
  start()
}
