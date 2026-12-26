/**
 * Jessica — SEO tick (Cloudflare Worker, zero dependencies).
 *
 * One job: on a schedule, ask GitHub to run the SEO watchdog on main. The
 * watchdog owns every decision (active-run check, freshness, failed-recovery
 * backoff); this worker only makes sure the request arrives when GitHub's own
 * cron does not fire. It cannot scan, publish, reset a sitemap or merge
 * anything: all it can do is start one workflow that already exists.
 *
 * Setup steps live in DEPLOY-AR.md beside this file; the reasoning lives in
 * ANALYSIS.md.
 */

const REPO = 'bishoynabilanis/jessica'
const WORKFLOW = 'seo-watchdog.yml'
const REF = 'main'
const ENDPOINT = `https://api.github.com/repos/${REPO}/actions/workflows/${WORKFLOW}/dispatches`

export default {
  async scheduled(event, env) {
    const token = env.GITHUB_DISPATCH_TOKEN
    if (!token) throw new Error('GITHUB_DISPATCH_TOKEN is not set')

    const res = await fetch(ENDPOINT, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/vnd.github+json',
        'X-GitHub-Api-Version': '2022-11-28',
        'Content-Type': 'application/json',
        'User-Agent': 'jessica-seo-tick',
      },
      body: JSON.stringify({ ref: REF }),
    })

    // 204 No Content is the only success answer. Anything else is a real
    // fault: throw so the invocation is marked failed and shows up in the
    // Worker's logs instead of looking like a quiet success.
    if (res.status !== 204) {
      const body = await res.text().catch(() => '')
      throw new Error(`watchdog dispatch failed: HTTP ${res.status} ${body.slice(0, 200)}`)
    }
  },
}
