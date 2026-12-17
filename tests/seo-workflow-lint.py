#!/usr/bin/env python3
"""Offline lint of the SEO workflows' trust-relevant expressions.

Parses the YAML and asserts the conditions the reviews require. No network,
no GitHub API, no credentials. Run: python3 tests/seo-workflow-lint.py
"""
import sys
from pathlib import Path

import yaml

ROOT = Path(__file__).resolve().parent.parent
failures = []


def need(name, cond):
    if not cond:
        failures.append(name)


watch = yaml.safe_load((ROOT / ".github/workflows/seo-watch.yml").read_text())
dog = yaml.safe_load((ROOT / ".github/workflows/seo-watchdog.yml").read_text())
raw_watch = (ROOT / ".github/workflows/seo-watch.yml").read_text()
raw_dog = (ROOT / ".github/workflows/seo-watchdog.yml").read_text()

# Watcher: main-only job gate, duplicate-mode guard, attempt-named marker,
# no long-lived Google key anywhere.
job_if = str(watch["jobs"]["watch"].get("if", ""))
need("watch job gated to refs/heads/main", "github.ref == 'refs/heads/main'" in job_if)
evaluate = watch["jobs"]["evaluate"]
need("evaluate also gated to main", "github.ref == 'refs/heads/main'" in evaluate["if"])
need("scan job is visible separately", watch["jobs"]["watch"]["needs"] == "evaluate")
need("only a scan decision runs the scan job", "needs.evaluate.outputs.decision == 'scan'" in job_if)
need("decision output comes from the guard", "steps.guard.outputs.decision" in evaluate["outputs"]["decision"])
guard_run = next(s["run"] for s in evaluate["steps"] if s.get("id") == "guard")
need("duplicate gets a visible notice and no scan decision", "decision=duplicate" in guard_run and "::notice title=Duplicate skipped" in guard_run)
need("guard uses duplicate mode", "seo-fresh.sh duplicate" in guard_run)
marker_step = [s for s in watch["jobs"]["watch"]["steps"] if s.get("name") == "Upload the completion marker"][0]
need("marker name carries the attempt", "run_attempt" in str(marker_step["with"]["name"]))
need("marker upload errors when missing", marker_step["with"].get("if-no-files-found") == "error")
need("no GSC_SERVICE_ACCOUNT in watcher", "GSC_SERVICE_ACCOUNT" not in raw_watch)
need("watcher carries no Google identity (split)", "id-token" not in raw_watch and "GSC_" not in raw_watch and "google-github-actions" not in raw_watch)
need("watchdog keeps actions:write off watcher", "actions: write" not in raw_watch)
report_step = [s for s in watch["jobs"]["watch"]["steps"] if s.get("name") == "Upload the report"][0]
need("report stays always() and best-effort", "always()" in str(report_step.get("if", "")))
need("report upload is continue-on-error", report_step.get("continue-on-error") is True)
need("report name is per-attempt (rerun-safe)", "run_attempt" in str(report_step["with"]["name"]))
need("reset is outside the recovery path", "SITEMAP_RESET" not in raw_watch and "reset_sitemap" not in raw_watch)
alert = watch["jobs"]["alert"]
need("failure alert can see an upstream failure even when the scan is skipped", all(token in alert["if"] for token in ("always()", "needs.evaluate.result == 'failure'", "needs.watch.result == 'failure'")))
need("failure alert has no token permissions", alert["permissions"] == {})
scan_step = None

# Watchdog: concurrency, job-level trigger binding, least-privilege split.
need("watchdog serializes itself", "concurrency" in dog and dog["concurrency"].get("group") == "seo-watchdog")
eval_if = str(dog["jobs"]["evaluate"].get("if", ""))
for token in (
    "github.event.workflow_run.name == 'Deploy Jessica to GitHub Pages'",
    "github.event.workflow_run.path == '.github/workflows/deploy.yml'",
    "github.event.workflow_run.head_repository.full_name == github.repository",
    "github.event.workflow_run.head_branch == 'main'",
    "github.event.workflow_run.conclusion == 'success'",
    "github.ref == 'refs/heads/main'",
):
    need(f"evaluate job binds: {token}", token in eval_if)
need("workflow_run fields stay out of shell", "github.event.workflow_run" not in str(dog["jobs"]["evaluate"]["steps"]))
need("evaluate has no actions:write", dog["jobs"]["evaluate"]["permissions"].get("actions") == "read")
need("dispatch only actions:write", dog["jobs"]["dispatch"]["permissions"] == {"actions": "write"})
need("dispatch has no checkout", all("checkout" not in str(s.get("uses", "")) for s in dog["jobs"]["dispatch"]["steps"]))
need("dispatch pins main + watchdog source", "--ref main -f source=watchdog" in str(dog["jobs"]["dispatch"]["steps"]))
need("dispatch needs evaluate", dog["jobs"]["dispatch"].get("needs") == "evaluate")
need("no Google identity in watchdog", "id-token" not in raw_dog and "GSC_" not in raw_dog)

if failures:
    for f in failures:
        print("FAIL ", f)
    print(f"----\npassed: lint, failed: {len(failures)}")
    sys.exit(1)
print("all workflow lint checks passed")
