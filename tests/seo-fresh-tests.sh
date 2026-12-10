#!/usr/bin/env bash
# Isolated tests for scripts/seo-fresh.sh. No network, no real repository,
# no live credentials or endpoints: every API response comes from fixture
# files via SEO_FRESH_FIXTURE_DIR, and "now" via SEO_FRESH_NOW. Fixture
# files may hold several page objects concatenated, exactly as
# gh api --paginate emits them. Marker payloads are validated by the one
# shared reader (scripts/seo-verify-marker.mjs), exactly as in production.
set -u
cd "$(dirname "$0")/.."
SCRIPT=scripts/seo-fresh.sh
PASS=0; FAIL=0
TMP=$(mktemp -d); trap 'rm -rf "$TMP"' EXIT
E() { date -u -d "$1" +%s; }
N=2026-12-11

run_json() { # id conclusion updated_iso created_iso attempt [event] [branch] [status] [actor]
  jq -nc --argjson id "$1" --arg c "$2" --arg u "$3" --arg cr "$4" --argjson a "${5:-1}" \
    --arg e "${6:-schedule}" --arg b "${7:-main}" --arg s "${8:-completed}" --arg ac "${9:-bishoynabilanis}" \
    '{id:$id,status:$s,conclusion:(if $c=="null" then null else $c end),updated_at:$u,created_at:$cr,run_attempt:$a,event:$e,head_branch:$b,actor:{login:$ac}}'
}

page() { # total run-json...
  local total="$1"; shift
  if [ "$#" -eq 0 ]; then
    jq -nc --argjson t "$total" '{total_count:$t,workflow_runs:[]}'
    return
  fi
  jq -nc --argjson t "$total" --argjson r "$(printf '%s\n' "$@" | jq -sc '.')" '{total_count:$t,workflow_runs:$r}'
}

wruns() { # dir file page...   (each page built by `page`)
  local d="$1" f="$2"; shift 2
  printf '%s\n' "$@" > "$d/$f"
}

warts() { # dir run_id [attempt] [expired] [scan_started] [completed]
  local d="$1" id="$2" att="${3:-1}" exp="${4:-false}" ss="${5:-$N 05:40:00Z}" co="${6:-$N 05:41:00Z}"
  jq -nc --arg n "seo-scan-ok-attempt-$att" --argjson e "$exp" \
    '{total_count:1,artifacts:[{id:555,name:$n,expired:$e}]}' > "$d/artifacts-$id.json"
  jq -nc --argjson r "$id" --argjson a "$att" --arg s "$ss" --arg c "$co" \
    '{marker:"seo-scan-ok",run:$r,attempt:$a,scan_started_at:$s,completed_at:$c}' > "$d/marker-555.json"
}

run_case() { # name mode now_iso expected [fault...]
  local name="$1" mode="$2" now="$3" want="$4"; shift 4
  local d="$TMP/$name"
  mkdir -p "$d"
  [ -f "$d/runs-window.json" ] || wruns "$d" runs-window.json "$(page 0)"
  [ -f "$d/runs-active.json" ] || wruns "$d" runs-active.json "$(page 0)"
  [ -f "$d/runs-6h.json" ]     || wruns "$d" runs-6h.json "$(page 0)"
  [ "$#" -eq 0 ] || printf '%s\n' "$@" > "$d/FAULTS"
  local got rc wantrc
  got=$(SEO_FRESH_FIXTURE_DIR="$d" SEO_FRESH_NOW="$(E "$now")" GITHUB_REPOSITORY=test/repo bash "$SCRIPT" "$mode" 2>/dev/null) && rc=0 || rc=$?
  case "$want" in
    FRESH) wantrc=0;; STALE) wantrc=1;; UNKNOWN) wantrc=2;; ACTIVE) wantrc=3;; SUPPRESS) wantrc=4;; *) wantrc=-1;;
  esac
  if [ "$got" = "$want" ] && [ "$rc" = "$wantrc" ]; then
    PASS=$((PASS+1)); printf 'PASS  %-34s -> %s (exit %s)\n' "$name" "$got" "$rc"
  else
    FAIL=$((FAIL+1)); printf 'FAIL  %-34s -> got %s (exit %s), want %s (exit %s)\n' "$name" "${got:-<none>}" "$rc" "$want" "$wantrc"
  fi
}

# 1. A valid marked scan in today's slot covers the day.
mkdir -p "$TMP/fresh-today"
wruns "$TMP/fresh-today" runs-window.json "$(page 1 "$(run_json 101 success "$N 05:41:00Z" "$N 05:37:00Z" 1)")"
warts "$TMP/fresh-today" 101 1
run_case fresh-today scheduled "$N 07:00:00Z" FRESH

# 2. No success anywhere in the window.
run_case stale-no-success scheduled "$N 07:00:00Z" STALE

# 3. Before 05:30 the previous day still counts.
mkdir -p "$TMP/late-yesterday"
wruns "$TMP/late-yesterday" runs-window.json "$(page 1 "$(run_json 102 success 2026-12-10T06:05:00Z 2026-12-10T06:00:00Z 1)")"
warts "$TMP/late-yesterday" 102 1 false "2026-12-10 06:00:00Z" "2026-12-10 06:05:00Z"
run_case late-yesterday scheduled "$N 04:00:00Z" FRESH

# 4. Completed skips (green, markerless) newer than a real success must not
#    hide it.
mkdir -p "$TMP/skips-hiding-success"
wruns "$TMP/skips-hiding-success" runs-window.json "$(page 7 \
  "$(run_json 201 success "$N 06:26:00Z" "$N 06:25:00Z" 1)" \
  "$(run_json 202 success "$N 06:21:00Z" "$N 06:20:00Z" 1)" \
  "$(run_json 203 success "$N 06:16:00Z" "$N 06:15:00Z" 1)" \
  "$(run_json 204 success "$N 06:11:00Z" "$N 06:10:00Z" 1)" \
  "$(run_json 205 success "$N 06:06:00Z" "$N 06:05:00Z" 1)" \
  "$(run_json 206 success "$N 06:01:00Z" "$N 06:00:00Z" 1)" \
  "$(run_json 207 success "$N 05:41:00Z" "$N 05:40:00Z" 1)")"
for i in 201 202 203 204 205 206; do jq -nc '{total_count:0,artifacts:[]}' > "$TMP/skips-hiding-success/artifacts-$i.json"; done
warts "$TMP/skips-hiding-success" 207 1
run_case skips-hiding-success scheduled "$N 07:00:00Z" FRESH

# 5. Reruns reuse the run id: a marker named for attempt 1 must not validate
#    a markerless attempt 2.
mkdir -p "$TMP/rerun-attempt-mismatch"
wruns "$TMP/rerun-attempt-mismatch" runs-window.json "$(page 1 "$(run_json 300 success "$N 06:00:00Z" "$N 05:50:00Z" 2)")"
warts "$TMP/rerun-attempt-mismatch" 300 1
run_case rerun-attempt-mismatch scheduled "$N 07:00:00Z" STALE

# 6. A rerun CREATED before the slot that actually scanned during it counts:
#    freshness reads scan_started_at, never run creation.
mkdir -p "$TMP/rerun-crossing-slot"
wruns "$TMP/rerun-crossing-slot" runs-window.json "$(page 1 "$(run_json 310 success "$N 05:46:00Z" "$N 05:20:00Z" 2)")"
warts "$TMP/rerun-crossing-slot" 310 2 false "$N 05:45:00Z" "$N 05:46:00Z"
run_case rerun-crossing-slot scheduled "$N 07:00:00Z" FRESH

# 7. An expired marker does not count: markerless, not faulted, so STALE.
mkdir -p "$TMP/expired-marker"
wruns "$TMP/expired-marker" runs-window.json "$(page 1 "$(run_json 400 success "$N 05:41:00Z" "$N 05:40:00Z" 1)")"
warts "$TMP/expired-marker" 400 1 true
run_case expired-marker scheduled "$N 07:00:00Z" STALE

# 8. A marker payload naming the wrong run or attempt is not proof.
mkdir -p "$TMP/wrong-payload-id"
wruns "$TMP/wrong-payload-id" runs-window.json "$(page 1 "$(run_json 410 success "$N 05:41:00Z" "$N 05:40:00Z" 1)")"
jq -nc '{total_count:1,artifacts:[{id:555,name:"seo-scan-ok-attempt-1",expired:false}]}' > "$TMP/wrong-payload-id/artifacts-410.json"
jq -nc '{marker:"seo-scan-ok",run:9999,attempt:1,scan_started_at:"2026-12-11 05:40:00Z",completed_at:"2026-12-11 05:41:00Z"}' > "$TMP/wrong-payload-id/marker-555.json"
run_case wrong-payload-id scheduled "$N 07:00:00Z" STALE

# 9. Insane marker times are not proof: future scan, or completion before start.
mkdir -p "$TMP/future-marker"
wruns "$TMP/future-marker" runs-window.json "$(page 1 "$(run_json 420 success "$N 05:41:00Z" "$N 05:40:00Z" 1)")"
warts "$TMP/future-marker" 420 1 false "2026-12-12 05:40:00Z" "2026-12-12 05:41:00Z"
run_case future-marker scheduled "$N 07:00:00Z" STALE
mkdir -p "$TMP/reversed-marker"
wruns "$TMP/reversed-marker" runs-window.json "$(page 1 "$(run_json 430 success "$N 05:41:00Z" "$N 05:40:00Z" 1)")"
warts "$TMP/reversed-marker" 430 1 false "$N 05:50:00Z" "$N 05:40:00Z"
run_case reversed-marker scheduled "$N 07:00:00Z" STALE

# 10. API faults are UNKNOWN, never proof of staleness.
run_case api-fault-window scheduled "$N 07:00:00Z" UNKNOWN runs-window
run_case api-fault-active recovery "$N 10:00:00Z" UNKNOWN runs-active
mkdir -p "$TMP/api-fault-artifacts"
wruns "$TMP/api-fault-artifacts" runs-window.json "$(page 1 "$(run_json 450 success "$N 05:41:00Z" "$N 05:40:00Z" 1)")"
run_case api-fault-artifacts scheduled "$N 07:00:00Z" UNKNOWN artifacts-450
mkdir -p "$TMP/api-fault-marker"
wruns "$TMP/api-fault-marker" runs-window.json "$(page 1 "$(run_json 460 success "$N 05:41:00Z" "$N 05:40:00Z" 1)")"
warts "$TMP/api-fault-marker" 460 1
run_case api-fault-marker scheduled "$N 07:00:00Z" UNKNOWN marker-555

# 11. Malformed or empty API output is UNKNOWN, not STALE.
mkdir -p "$TMP/malformed-window"
printf 'this is not json\n' > "$TMP/malformed-window/runs-window.json"
run_case malformed-window scheduled "$N 07:00:00Z" UNKNOWN
mkdir -p "$TMP/empty-window"
: > "$TMP/empty-window/runs-window.json"
run_case empty-window scheduled "$N 07:00:00Z" UNKNOWN

# 12. Multi-page gh --paginate output: total_count repeats per page (max, not
#     sum); the marked success on page 2 is found.
mkdir -p "$TMP/multi-page"
wruns "$TMP/multi-page" runs-window.json \
  "$(page 3 "$(run_json 501 success "$N 06:10:00Z" "$N 06:05:00Z" 1)" "$(run_json 502 success "$N 06:00:00Z" "$N 05:55:00Z" 1)")" \
  "$(page 3 "$(run_json 503 success "$N 05:41:00Z" "$N 05:40:00Z" 1)")"
jq -nc '{total_count:0,artifacts:[]}' > "$TMP/multi-page/artifacts-501.json"
jq -nc '{total_count:0,artifacts:[]}' > "$TMP/multi-page/artifacts-502.json"
warts "$TMP/multi-page" 503 1
run_case multi-page scheduled "$N 07:00:00Z" FRESH

# 13. Off-branch runs never count, even with a valid marker.
mkdir -p "$TMP/off-branch"
wruns "$TMP/off-branch" runs-window.json "$(page 1 "$(run_json 600 success "$N 05:41:00Z" "$N 05:40:00Z" 1 schedule dev)")"
warts "$TMP/off-branch" 600 1
run_case off-branch scheduled "$N 07:00:00Z" STALE

# 14. Duplicate mode (the watcher guard): freshness only. An in_progress run
#     (possibly the watcher itself) must not produce ACTIVE, and the
#     active-run fixture is never consulted.
mkdir -p "$TMP/duplicate-self-active"
wruns "$TMP/duplicate-self-active" runs-window.json "$(page 2 \
  "$(run_json 99 null "$N 07:00:00Z" "$N 06:55:00Z" 1 workflow_dispatch main in_progress)" \
  "$(run_json 700 success "$N 05:41:00Z" "$N 05:40:00Z" 1)")"
warts "$TMP/duplicate-self-active" 700 1
run_case duplicate-self-active duplicate "$N 07:00:00Z" FRESH
mkdir -p "$TMP/duplicate-stale-not-active"
wruns "$TMP/duplicate-stale-not-active" runs-active.json "$(page 1 "$(run_json 98 null "$N 07:00:00Z" "$N 06:55:00Z" 1 workflow_dispatch main in_progress)")"
run_case duplicate-stale-not-active duplicate "$N 07:00:00Z" STALE

# 15. Recovery: a queued or running seo-watch run on main means ACTIVE.
mkdir -p "$TMP/recovery-active"
wruns "$TMP/recovery-active" runs-active.json "$(page 1 "$(run_json 800 null "$N 09:30:00Z" "$N 09:30:00Z" 1 schedule main in_progress)")"
run_case recovery-active recovery "$N 10:00:00Z" ACTIVE

# 16. Backoff policy: only an actual failed automated recovery (failed
#     workflow_dispatch by the watchdog's own actor) suppresses.
mkdir -p "$TMP/backoff-failed-dispatch"
wruns "$TMP/backoff-failed-dispatch" runs-6h.json "$(page 1 "$(run_json 900 failure "$N 07:40:00Z" "$N 07:30:00Z" 1 workflow_dispatch main completed 'github-actions[bot]')")"
run_case backoff-failed-dispatch recovery "$N 10:00:00Z" SUPPRESS
# A failed MANUAL dispatch (human actor) never suppresses.
mkdir -p "$TMP/backoff-failed-manual"
wruns "$TMP/backoff-failed-manual" runs-6h.json "$(page 1 "$(run_json 905 failure "$N 07:40:00Z" "$N 07:30:00Z" 1 workflow_dispatch main completed bishoynabilanis)")"
run_case backoff-failed-manual recovery "$N 10:00:00Z" STALE
# A failed SCHEDULED run never suppresses: recovering from it is the job.
mkdir -p "$TMP/backoff-failed-schedule"
wruns "$TMP/backoff-failed-schedule" runs-6h.json "$(page 1 "$(run_json 901 failure "$N 05:40:00Z" "$N 05:37:00Z" 1 schedule)")"
run_case backoff-failed-schedule recovery "$N 10:00:00Z" STALE
# A cancelled dispatch need not have done real work: never suppresses.
mkdir -p "$TMP/backoff-cancelled"
wruns "$TMP/backoff-cancelled" runs-6h.json "$(page 1 "$(run_json 902 cancelled "$N 07:40:00Z" "$N 07:30:00Z" 1 workflow_dispatch main completed 'github-actions[bot]')")"
run_case backoff-cancelled recovery "$N 10:00:00Z" STALE
# Completed skips (green markerless, or conclusion "skipped") never count.
mkdir -p "$TMP/skip-not-attempt"
wruns "$TMP/skip-not-attempt" runs-6h.json "$(page 2 \
  "$(run_json 903 success "$N 07:40:00Z" "$N 07:35:00Z" 1 workflow_dispatch main completed 'github-actions[bot]')" \
  "$(run_json 904 skipped "$N 08:05:00Z" "$N 08:00:00Z" 1 schedule)")"
run_case skip-not-attempt recovery "$N 10:00:00Z" STALE

# 17. Boundary: recovery acts on the 05:30 slot only from 09:10 UTC.
mkdir -p "$TMP/boundary-before"
wruns "$TMP/boundary-before" runs-window.json "$(page 1 "$(run_json 1000 success 2026-12-10T06:05:00Z 2026-12-10T06:00:00Z 1)")"
warts "$TMP/boundary-before" 1000 1 false "2026-12-10 06:00:00Z" "2026-12-10 06:05:00Z"
run_case boundary-before recovery "$N 09:09:59Z" FRESH
mkdir -p "$TMP/boundary-after"
run_case boundary-after recovery "$N 09:10:00Z" STALE

# 18. Cutover: pre-patch green runs have no marker and never count.
mkdir -p "$TMP/cutover-markerless-green"
wruns "$TMP/cutover-markerless-green" runs-window.json "$(page 1 "$(run_json 1100 success "$N 05:41:00Z" "$N 05:40:00Z" 1)")"
jq -nc '{total_count:0,artifacts:[]}' > "$TMP/cutover-markerless-green/artifacts-1100.json"
run_case cutover-markerless-green scheduled "$N 07:00:00Z" STALE

# 19. The server reporting more rows than delivered is incomplete history.
mkdir -p "$TMP/incomplete-history"
wruns "$TMP/incomplete-history" runs-window.json "$(page 200 "$(run_json 1200 success "$N 05:41:00Z" "$N 05:40:00Z" 1)")"
run_case incomplete-history scheduled "$N 07:00:00Z" UNKNOWN

# 20. A runs response that is an empty object is not parseable history.
mkdir -p "$TMP/shape-empty-object"
printf '{}\n' > "$TMP/shape-empty-object/runs-window.json"
run_case shape-empty-object scheduled "$N 07:00:00Z" UNKNOWN

# 21. Wrongly typed fields (total_count string, run id string) are UNKNOWN.
mkdir -p "$TMP/shape-wrong-types"
cat > "$TMP/shape-wrong-types/runs-window.json" <<'JSON'
{"total_count":"1","workflow_runs":[{"id":"1300","status":"completed","conclusion":"success","updated_at":"2026-12-11T05:41:00Z","created_at":"2026-12-11T05:40:00Z","run_attempt":1,"event":"schedule","head_branch":"main","actor":{"login":"bishoynabilanis"}}]}
JSON
run_case shape-wrong-types scheduled "$N 07:00:00Z" UNKNOWN

# 22. A run without head_branch never silently counts as main.
mkdir -p "$TMP/shape-missing-branch"
wruns "$TMP/shape-missing-branch" runs-window.json "$(jq -nc '{total_count:1,workflow_runs:[{id:1301,status:"completed",conclusion:"success",updated_at:"2026-12-11T05:41:00Z",created_at:"2026-12-11T05:40:00Z",run_attempt:1,event:"schedule",actor:{login:"bishoynabilanis"}}]}')"
run_case shape-missing-branch scheduled "$N 07:00:00Z" UNKNOWN

# 23. An artifacts response that is an empty object is not parseable.
mkdir -p "$TMP/shape-artifacts-object"
wruns "$TMP/shape-artifacts-object" runs-window.json "$(page 1 "$(run_json 1400 success "$N 05:41:00Z" "$N 05:40:00Z" 1)")"
printf '{}\n' > "$TMP/shape-artifacts-object/artifacts-1400.json"
run_case shape-artifacts-object scheduled "$N 07:00:00Z" UNKNOWN

# 24. Wrongly typed artifact fields (string id) are UNKNOWN.
mkdir -p "$TMP/shape-artifacts-types"
wruns "$TMP/shape-artifacts-types" runs-window.json "$(page 1 "$(run_json 1500 success "$N 05:41:00Z" "$N 05:40:00Z" 1)")"
jq -nc '{total_count:1,artifacts:[{id:"555",name:"seo-scan-ok-attempt-1",expired:false}]}' > "$TMP/shape-artifacts-types/artifacts-1500.json"
run_case shape-artifacts-types scheduled "$N 07:00:00Z" UNKNOWN

# 25. A real ZIP through the artifact download path validates the marker.
mkdir -p "$TMP/real-zip-download"
wruns "$TMP/real-zip-download" runs-window.json "$(page 1 "$(run_json 1600 success "$N 05:41:00Z" "$N 05:37:00Z" 1)")"
jq -nc '{total_count:1,artifacts:[{id:777,name:"seo-scan-ok-attempt-1",expired:false}]}' > "$TMP/real-zip-download/artifacts-1600.json"
jq -nc --argjson r 1600 --argjson a 1 --arg s "$N 05:40:00Z" --arg c "$N 05:41:00Z" \
  '{marker:"seo-scan-ok",run:$r,attempt:$a,scan_started_at:$s,completed_at:$c}' > "$TMP/real-zip-download/payload.json"
python3 - "$TMP/real-zip-download/payload.json" "$TMP/real-zip-download/marker-777.zip" <<'PY'
import sys, zipfile
with open(sys.argv[1], 'rb') as f:
    data = f.read()
with zipfile.ZipFile(sys.argv[2], 'w', zipfile.ZIP_DEFLATED) as z:
    z.writestr('seo-scan-ok.json', data)
PY
rm "$TMP/real-zip-download/payload.json"
run_case real-zip-download scheduled "$N 07:00:00Z" FRESH

echo "----"
echo "passed: $PASS  failed: $FAIL"
[ "$FAIL" -eq 0 ]
