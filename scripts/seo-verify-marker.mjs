#!/usr/bin/env node
/*
 * The shell-side entry to the one shared marker reader. seo-fresh.sh calls
 * this with either a downloaded artifact zip (real mode) or a payload file
 * (fixture mode); validation itself lives in scripts/seo-lib.mjs so the
 * freshness rule and the watermark reader can never drift.
 *
 * Usage: seo-verify-marker.mjs (--zip FILE | --payload FILE) --run ID --attempt N --now EPOCH_SECONDS
 * Stdout on success: the marker's scan_started_at.
 * Exit 0 = valid marker for that exact run and attempt.
 * Exit 1 = present but not proof (wrong run/attempt, insane or missing times).
 * Exit 2 = fault (unreadable zip or unparseable payload): never treat as
 *          staleness; the caller reports UNKNOWN.
 */
import fs from 'node:fs'
import { unzipEntry, validateMarker } from './seo-lib.mjs'

const args = {}
for (let i = 2; i < process.argv.length; i += 2) args[process.argv[i]] = process.argv[i + 1]

try {
  let payload
  if (args['--payload']) {
    payload = JSON.parse(fs.readFileSync(args['--payload'], 'utf8'))
  } else if (args['--zip']) {
    payload = JSON.parse(unzipEntry(fs.readFileSync(args['--zip']), 'seo-scan-ok.json').toString('utf8'))
  } else {
    console.error('usage: --zip FILE | --payload FILE, with --run --attempt --now')
    process.exit(64)
  }
  if (
    !validateMarker(payload, {
      runId: args['--run'],
      attempt: Number(args['--attempt']),
      now: Number(args['--now']) * 1000,
    })
  ) {
    process.exit(1)
  }
  console.log(payload.scan_started_at)
} catch (error) {
  console.error(error.message)
  process.exit(2)
}
