# Why the SEO watch needs an external tick

## What happened on 2026-12-26

- No `schedule` run of `seo-watch.yml` landed at 05:37 or 06:11 UTC. The last real scan before the gap was run 51785736221 (2026-12-25T12:33Z, artifact `seo-scan-ok-attempt-1`).
- The watchdog's own two-hourly cron last fired at 02:26Z. Between 04:08Z and 06:37Z it only ran on `push` and `workflow_run` events, and every one of those evaluations correctly answered FRESH, because recovery's window (`now - 3h40m`) still covered the Dec 25 scan.
- Nothing in the decision rule was broken. It already keys on the `seo-scan-ok-attempt-<attempt>` artifact, never on a green run: run 51597100273 (Dec 24 13:42Z) is green with zero artifacts, and the next day's run still scanned, which proves a markerless green run cannot close the loop.
- The gap was trigger availability alone: for 22 hours neither GitHub cron fired. A manual dispatch (run 51913293413, 2026-12-26T07:07Z) produced the missing scan and marker.

## Design

- `worker.js` is a Cloudflare Worker with a single `scheduled` handler. It posts `{"ref":"main"}` to
  `POST /repos/bishoynabilanis/jessica/actions/workflows/seo-watchdog.yml/dispatches`.
- Cron `*/30 9-14 * * *` in UTC. 09:10 UTC is the first moment recovery can act; the last tick of the day is 14:30 UTC, so the window closes there (not 14:59). Twelve ticks a day, eleven of which can act (the 09:00 tick always answers FRESH), inside the free plan.
- The tick decides nothing. It only asks the watchdog to evaluate, so `scripts/seo-fresh.sh recovery` stays the single rule: active-run check, freshness, failed-recovery backoff, then dispatch `seo-watch.yml` with `source=watchdog`.
- No existing workflow file changes. `seo-watchdog.yml` already exposes `workflow_dispatch` and already gates it to `refs/heads/main`, so the external trigger needs no new event and no new job.

## Trust boundaries

- The worker has no `fetch` handler, so nothing on the internet can call it. Cloudflare's scheduler is its only trigger.
- It holds one secret, `GITHUB_DISPATCH_TOKEN`: a fine-grained PAT limited to this repository with `Actions: Read and write` and no other permission. That can start, cancel and re-run workflows; it cannot push code, read repository secrets, change settings or merge.
- It is deliberately a separate worker from `jessica-ai`, the public Gemini proxy. That proxy is internet-facing and parses untrusted input; it must never share a runtime namespace with a GitHub write token.
- If the token leaks, the worst case is workflow control: extra watchdog evaluations (which still obey the freshness rule and cannot force a scan inside a proven window), and cancelling or re-running runs. Rotating the token in Cloudflare is the recovery, and a rotated or expired token makes every tick throw HTTP 401, which is why DEPLOY-AR.md asks for the log check.

## Known risks, recorded and accepted

1. **Recovery offset.** `seo-fresh.sh recovery` anchors its window at `now - 3h40m`, so the watchdog cannot act before 09:10 UTC. That is deliberate: it waits for the 06:11 backup slot plus GitHub's usual delay. Left unchanged; the first tick that can act is 09:30, twenty minutes after recovery's window opens — the 09:00 tick always answers FRESH.
2. **Late scheduled runs.** A GitHub cron that lands hours late (as the 12:33 run did on Dec 25) is a normal duplicate: the guard sees the tick's marker and skips the scan. No double scan, no double notification.
3. **One more dependency.** If Cloudflare is down for a whole day, behaviour is exactly what it is today: GitHub's crons only.

## Alternatives considered

- **A hosted cron service** (cron-job.org and similar): free and quick, but the token would live in someone else's dashboard and every request would leave their infrastructure with the token attached. Rejected.
- **An uptime monitor pinging a public endpoint**: still needs the endpoint and the token, so it adds a service without removing the secret. Rejected.
- **A GitHub App installation token inside the worker**: no long-lived token, but a private key plus JWT signing and an extra exchange per tick. Stricter, and worth doing later if the owner prefers it; noted here, not implemented.
- **More GitHub cron slots**: still GitHub's scheduler, which is the component that failed. Rejected.

## Rollback

Delete the worker's cron trigger, or the worker. Nothing in this repository changes either way, and `seo-watch.yml` / `seo-watchdog.yml` keep behaving exactly as they do now.
