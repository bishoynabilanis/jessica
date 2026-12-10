#!/usr/bin/env bash
# seo-fresh.sh — the one freshness rule for the SEO watch, shared by the
# guard step in seo-watch.yml and by seo-watchdog.yml so the two cannot drift.
#
# Usage: scripts/seo-fresh.sh <duplicate|scheduled|recovery>
# Stdout: a single verdict word. Stderr: a human reason.
#   FRESH    exit 0  a real scan succeeded within the required window
#   STALE    exit 1  history is complete and no real success is in the window
#   UNKNOWN  exit 2  API fault or incomplete history; never proof of staleness
#   ACTIVE   exit 3  recovery only: a seo-watch run is queued/running now
#   SUPPRESS exit 4  recovery only: STALE but a failed recovery ran in the last 6h
#
# Modes:
#   duplicate  freshness only. Used by the watcher guard, whose own run is
#              already in progress: no active-run check, no backoff. Skipping
#              is the only decision a watcher ever makes.
#   scheduled  same freshness rule as duplicate; kept for readability.
#   recovery   watchdog dispatch eligibility: active-run check, freshness,
#              then failed-recovery backoff.
#
# A "real success" is a completed seo-watch run on main whose latest attempt
# uploaded a non-expired artifact named seo-scan-ok-attempt-<N>, where N is
# the run's current run_attempt. The scan writes that marker only after the
# site checks and the IndexNow submission succeed, so a green run without it
# is a skipped duplicate and never counts. Reruns reuse the run ID and the
# per-attempt artifacts endpoint is not reliable, so attempt matching is done
# by artifact NAME against the documented run-level artifacts endpoint: a
# marker left by attempt 1 can never validate a markerless attempt 2.
#
# Only runs on the protected main branch count: the API queries pass
# branch=main and results are filtered again on head_branch here.
#
# Required window: real success since the most recent 05:30 UTC at or before
# now (duplicate/scheduled) or at or before now minus 3h40m (recovery, so
# recovery waits for the 06:11 UTC backup slot plus GitHub's usual delay and
# starts acting at 09:10 UTC).
#
# Backoff (recovery, on STALE): only an actual failed recovery attempt
# suppresses: conclusion == "failure" on a workflow_dispatch run created in
# the last 6h. A failed SCHEDULED run never suppresses, because recovering
# from it is exactly the watchdog's job; cancellations, skips and green
# no-op runs need not have done real work and never count.
#
# Pagination: window and backoff queries use gh api --paginate, whose output
# is one JSON object per page concatenated; every read slurps all pages,
# takes total_count as the MAX across pages (GitHub repeats it per page) and
# sums the rows. Any parse failure, or a total_count beyond the rows
# delivered, is UNKNOWN: never proof of staleness.
#
# Test mode: with SEO_FRESH_FIXTURE_DIR set, no network call is made; canned
# API responses come from files instead:
#   runs-window.json          answer for the required-window list
#   runs-active.json          answer for the active check (recovery)
#   runs-6h.json              answer for the 6h backoff list (recovery)
#   artifacts-<run_id>.json   run-level artifact list for one run
#   FAULTS                    optional; one faulted API name per line
#     (names: runs-window, runs-active, runs-6h, artifacts-<id>)
# A fixture file may hold several page objects concatenated, exactly as
# gh api --paginate emits them. SEO_FRESH_NOW overrides "now" (unix
# seconds, UTC) for tests.
set -euo pipefail

MODE="${1:?usage: seo-fresh.sh <duplicate|scheduled|recovery>}"
case "$MODE" in duplicate|scheduled|recovery) ;; *) echo "bad mode: $MODE" >&2; exit 64 ;; esac

REPO="${GITHUB_REPOSITORY:-bishoynabilanis/jessica}"
MARKER="seo-scan-ok-attempt"
WF="seo-watch.yml"
FIX="${SEO_FRESH_FIXTURE_DIR:-}"
now="${SEO_FRESH_NOW:-$(date -u +%s)}"

anchor() { # anchor <epoch> → epoch of the most recent 05:30 UTC at or before it
  local day a
  day=$(date -u -d "@$1" +%F)
  a=$(date -u -d "$day 05:30" +%s)
  if [ "$a" -gt "$1" ]; then a=$((a - 86400)); fi
  echo "$a"
}

req=$(anchor "$now")
if [ "$MODE" = recovery ]; then req=$(anchor $((now - 13200))); fi
req_iso=$(date -u -d "@$req" +'%Y-%m-%dT%H:%M:%SZ')

say() { echo "$*" >&2; }

fault() { # fault <api-name> → true if that call is faulted in fixture mode
  [ -n "$FIX" ] && [ -f "$FIX/FAULTS" ] && grep -qx "$1" "$FIX/FAULTS"
}

api() { # api <name> <gh api arguments...>
  local name=$1; shift
  if [ -n "$FIX" ]; then
    if fault "$name"; then return 1; fi
    cat "$FIX/$name.json"
  else
    gh api "$@"
  fi
}

# list_runs <api-name> <gh args...> → prints one combined JSON array of runs
# on main on stdout; exit 2 on fault, unparseable output, or incomplete
# history (total_count beyond the rows received). Incomplete history is
# UNKNOWN, never proof of staleness.
list_runs() {
  local name=$1; shift
  local out total got arr
  if ! out=$(api "$name" "$@"); then
    say "api fault on $name"
    return 2
  fi
  # An empty successful body is not parseable history: UNKNOWN, never STALE.
  if [ -z "$out" ]; then
    say "empty response on $name"
    return 2
  fi
  # Every page must be a typed workflow-runs response: a nonnegative integer
  # total_count and a workflow_runs array of records with the fields this
  # rule reads, correctly typed. head_branch is required, never defaulted to
  # main. Anything else is UNKNOWN, never STALE.
  if ! jq -se '
      length > 0 and all(.[];
        ((.total_count | type) == "number" and .total_count >= 0 and (.total_count | floor) == .total_count)
        and ((.workflow_runs | type) == "array")
        and all(.workflow_runs[];
          (.id | type) == "number"
          and (.status | type) == "string"
          and (.head_branch | type) == "string"
          and ((.conclusion == null) or (.conclusion | type) == "string")
          and ((.run_attempt == null) or (.run_attempt | type) == "number")
          and ((.event == null) or (.event | type) == "string")
          and ((.actor == null) or (((.actor.login // "") | type) == "string"))))
      ' <<<"$out" >/dev/null 2>&1; then
    say "response on $name is not a typed workflow-runs list"
    return 2
  fi
  # gh --paginate repeats total_count on every page: max, not sum.
  if ! total=$(jq -sr 'map(.total_count) | max' <<<"$out" 2>/dev/null); then
    say "unparseable response on $name"
    return 2
  fi
  if ! got=$(jq -sr 'map(.workflow_runs | length) | add' <<<"$out" 2>/dev/null); then
    say "unparseable response on $name"
    return 2
  fi
  # The active-run check only reads the newest page (any active run is among
  # the newest), so an untrimmed total_count is fine there; everywhere else
  # incomplete history is UNKNOWN, never proof of staleness.
  if [ "$name" != runs-active ] && [ "$total" -gt "$got" ]; then
    say "incomplete history on $name: total=$total got=$got"
    return 2
  fi
  if ! arr=$(jq -sc '[.[] | .workflow_runs[] | select(.head_branch == "main")]' <<<"$out" 2>/dev/null); then
    say "unparseable response on $name"
    return 2
  fi
  echo "$arr"
}

# has_marker <run_id> <attempt> → prints the marker's scan_started_at and
# returns 0 when that exact attempt carries a VALID marker: matched by
# artifact name on the documented run-level artifacts endpoint, then
# validated by the one shared reader (scripts/seo-verify-marker.mjs, the same
# rules the watermark reader uses): exact run and attempt, start not after
# completion, no future or ancient timestamps. Exit 1 = absent or not proof;
# exit 2 = API fault, unparseable output, or incomplete list: UNKNOWN.
has_marker() {
  local name="artifacts-$1" out total got aid
  if ! out=$(api "$name" "repos/$REPO/actions/runs/$1/artifacts?per_page=100"); then
    say "api fault on $name"
    return 2
  fi
  # The artifact list must be the typed shape this rule reads: a nonnegative
  # integer total_count and artifacts with numeric id, string name, boolean
  # expired. Anything else is UNKNOWN, never STALE.
  if ! jq -e '
      ((.total_count | type) == "number" and .total_count >= 0 and (.total_count | floor) == .total_count)
      and ((.artifacts | type) == "array")
      and all(.artifacts[]; (.id | type) == "number" and (.name | type) == "string" and (.expired | type) == "boolean")' <<<"$out" >/dev/null 2>&1; then
    say "artifacts response on $name is not the expected shape"
    return 2
  fi
  if ! total=$(jq -r '.total_count' <<<"$out" 2>/dev/null); then
    say "unparseable artifacts response on $name"
    return 2
  fi
  if ! got=$(jq -r '.artifacts | length' <<<"$out" 2>/dev/null); then
    say "unparseable artifacts response on $name"
    return 2
  fi
  if [ "$total" -gt "$got" ]; then
    say "incomplete artifact list on $name: total=$total got=$got"
    return 2
  fi
  aid=$(jq -r --arg m "$MARKER-$2" '[(.artifacts // [])[] | select(.name == $m and (.expired | not))] | .[0].id // empty' <<<"$out")
  [ -n "$aid" ] || return 1
  if [ -n "$FIX" ]; then
    if fault "marker-$aid"; then say "api fault on marker-$aid"; return 2; fi
    if [ -f "$FIX/marker-$aid.zip" ]; then
      node scripts/seo-verify-marker.mjs --zip "$FIX/marker-$aid.zip" --run "$1" --attempt "$2" --now "$now" 2>/dev/null
    elif [ -f "$FIX/marker-$aid.json" ]; then
      node scripts/seo-verify-marker.mjs --payload "$FIX/marker-$aid.json" --run "$1" --attempt "$2" --now "$now" 2>/dev/null
    else
      say "fixture missing marker-$aid.json/.zip"
      return 2
    fi
  else
    local z
    z=$(mktemp /tmp/seo-marker-XXXXXX.zip)
    trap 'rm -f "$z"' RETURN
    if ! gh api "repos/$REPO/actions/artifacts/$aid/zip" > "$z" 2>/dev/null; then
      say "marker download fault on $name"
      return 2
    fi
    node scripts/seo-verify-marker.mjs --zip "$z" --run "$1" --attempt "$2" --now "$now" 2>/dev/null
  fi
}

# ---- recovery-only pre-checks ------------------------------------------------
if [ "$MODE" = recovery ]; then
  if ! active=$(list_runs runs-active "repos/$REPO/actions/workflows/$WF/runs?branch=main&per_page=10"); then
    echo UNKNOWN; exit 2
  fi
  n=$(jq '[.[] | select(.status == "queued" or .status == "in_progress" or .status == "waiting")] | length' <<<"$active")
  if [ "$n" -gt 0 ]; then
    say "a seo-watch run is already queued or running"
    echo ACTIVE; exit 3
  fi
fi

# ---- freshness window ---------------------------------------------------------
# Runs are listed by creation with a two-day lookback so a run that was
# created or queued before the slot but actually scanned during it is still
# eligible; the freshness decision itself compares the marker's
# scan_started_at, never the run's creation time.
lookback_iso=$(date -u -d "@$((req - 172800))" +'%Y-%m-%dT%H:%M:%SZ')
if ! runs=$(list_runs runs-window "repos/$REPO/actions/workflows/$WF/runs?branch=main&created=%3E%3D${lookback_iso}&per_page=100" --paginate); then
  echo UNKNOWN; exit 2
fi

# Newest first. A fault before any proof is UNKNOWN; a marker that fails
# validation makes its run unproven, never fresh.
count=$(jq 'length' <<<"$runs")
i=0
while [ "$i" -lt "$count" ]; do
  row=$(jq -c ".[$i]" <<<"$runs")
  concl=$(jq -r '.conclusion // ""' <<<"$row")
  if [ "$concl" = "success" ]; then
    id=$(jq -r '.id' <<<"$row")
    att=$(jq -r '.run_attempt // 1' <<<"$row")
    rc=0
    started=$(has_marker "$id" "$att") || rc=$?
    if [ "$rc" -eq 2 ]; then
      echo UNKNOWN; exit 2
    elif [ "$rc" -eq 0 ]; then
      s_epoch=$(date -u -d "$started" +%s 2>/dev/null || echo 0)
      if [ "$s_epoch" -ge "$req" ]; then
        say "real success: run $id attempt $att scanned at $started (window since $req_iso)"
        echo FRESH; exit 0
      fi
      say "proven scan at $started predates the required window ($req_iso)"
    fi
  fi
  i=$((i + 1))
done

say "no real success since $req_iso"

# ---- recovery backoff -----------------------------------------------------------
if [ "$MODE" = recovery ]; then
  since6_iso=$(date -u -d "@$((now - 21600))" +'%Y-%m-%dT%H:%M:%SZ')
  if ! recent=$(list_runs runs-6h "repos/$REPO/actions/workflows/$WF/runs?branch=main&created=%3E%3D${since6_iso}&per_page=100" --paginate); then
    echo UNKNOWN; exit 2
  fi
  # Only an actual failed automated recovery suppresses: a failed
  # workflow_dispatch run dispatched by the watchdog itself (actor
  # github-actions[bot]). A failed MANUAL dispatch (a human actor) never
  # counts, and neither do failed scheduled runs, cancellations or skips.
  att=$(jq '[.[] | select(.conclusion == "failure" and ((.event // "") == "workflow_dispatch") and ((.actor.login // "") == "github-actions[bot]"))] | length' <<<"$recent")
  if [ "$att" -gt 0 ]; then
    say "$att failed recovery attempt(s) in the last 6h; backing off"
    echo SUPPRESS; exit 4
  fi
fi

echo STALE; exit 1
