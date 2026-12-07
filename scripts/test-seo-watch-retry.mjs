// Behavior test for checkUrls retry/backoff in seo-watch.mjs.
// Extracts the real function source from the file and runs it against a stubbed get().
// Exits 1 on any failure; prints a line per scenario.
import fs from 'node:fs'

const src = fs.readFileSync(new URL('./seo-watch.mjs', import.meta.url), 'utf8')
const m = src.match(/async function checkUrls[\s\S]*?\n}/)
if (!m) { console.error('checkUrls not found in seo-watch.mjs'); process.exit(1) }

let stubGet, stubRecord
const get = (...a) => stubGet(...a)
const record = (...a) => stubRecord(...a)

function load(source) {
  return new Function('get', 'record', 'canonicalOf', 'SITE', 'sleep', `return (${source})`)(
    get, record, () => true, 'https://example.test', () => Promise.resolve())
}
let bad = 0

function scenario(name, responses, wantOk, wantCalls) {
  const calls = []
  const rows = []
  stubGet = async () => {
    const r = responses[Math.min(calls.length, responses.length - 1)]
    calls.push(r)
    if (r instanceof Error) throw r
    return r
  }
  stubRecord = (n, ok, detail) => rows.push({ n, ok, detail })
  return { calls, rows, run: async (checkUrls) => {
    const badCount = await checkUrls(['https://example.test/x/'])
    const ok = rows[0]?.ok
    const pass = ok === wantOk && calls.length === wantCalls && badCount === (wantOk ? 0 : 1)
    console.log(`${pass ? 'pass' : 'FAIL'} ${name}: ok=${ok} calls=${calls.length} detail=${rows[0]?.detail}`)
    if (!pass) bad++
  } }
}

const R200 = { status: 200, type: 'text/html', text: '<html><head><title>t</title></head></html>' }
const R503 = { status: 503, type: 'text/html', text: 'deploying' }

async function main() {
  const checkUrls = load(m[0])
  await scenario('recovers from two 503s', [R503, R503, R200], true, 3).run(checkUrls)
  await scenario('fails after three 503s', [R503], false, 3).run(checkUrls)
  await scenario('no retry on first 200', [R200], true, 1).run(checkUrls)
  await scenario('recovers from network errors', [new Error('boom'), new Error('boom'), R200], true, 3).run(checkUrls)
  await scenario('fails after three network errors', [new Error('boom')], false, 3).run(checkUrls)

  // Mutant: retries disabled must make "recovers from two 503s" fail.
  const mutated = m[0].replace('attempts < 3', 'attempts < 1')
  if (mutated === m[0]) { console.error('FAIL mutant anchor missed'); bad++ }
  else {
    const mutantUrls = load(mutated)
    const sc = scenario('mutant no-retry', [R503, R503, R200], false, 1)
    // The mutant must NOT recover: expect ok=false with 1 call.
    await sc.run(mutantUrls)
  }

  if (bad) { console.error(`${bad} scenario(s) failed`); process.exit(1) }
  console.log('seo-watch retry: all scenarios pass')
}
main()
