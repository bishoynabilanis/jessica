/**
 * GA4 consent, kept in step with the usage-counter switch in Settings.
 *
 * The tag in the page head reads the same setting and does not load at all when
 * the switch is off, so the switch stops the measurement rather than changing
 * what it says. This module covers the case the head cannot: the switch is
 * flipped while the app is already open.
 */
type Gtag = (...args: unknown[]) => void

declare global {
  interface Window {
    gtag?: Gtag
    dataLayer?: unknown[]
  }
}

export const MEASUREMENT_ID = 'G-BQLSH38EKT'

export function syncAnalyticsConsent(enabled: boolean): void {
  if (typeof window === 'undefined' || typeof window.gtag !== 'function') return
  window.gtag('consent', 'update', {
    analytics_storage: enabled ? 'granted' : 'denied',
    ad_storage: 'denied',
    ad_user_data: 'denied',
    ad_personalization: 'denied',
  })
}
