#!/usr/bin/env node
/**
 * Verifies catalog freshness and structured partner platform coverage:
 *  1. Every vendor in src/data/vendors.ts has a YYYY-MM lastVerified stamp
 *     within MAX_AGE_MONTHS (default 4; override via FRESHNESS_MAX_MONTHS).
 *  2. Every Logitech, Poly, and Neat device has an explicit entry in
 *     src/data/partnerPlatforms.ts (and no stale orphan keys exist).
 *  3. Prints lifecycle breakdown (current / superseded / eos / upcoming).
 */
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const root = join(__dirname, '..')
const maxMonths = Number(process.env.FRESHNESS_MAX_MONTHS ?? 4)

let fails = 0

// 1. Vendor lastVerified freshness
const vendorsSrc = readFileSync(join(root, 'src/data/vendors.ts'), 'utf8')
const vendorMatches = [
  ...vendorsSrc.matchAll(
    /id:\s*'(cisco|logitech|poly|neat)'[\s\S]*?lastVerified:\s*'(\d{4}-\d{2})'/g,
  ),
]

const now = new Date()
const nowMonths = now.getUTCFullYear() * 12 + now.getUTCMonth()

if (vendorMatches.length < 4) {
  console.log(`FAIL\tvendors.ts missing lastVerified on one or more vendors (found ${vendorMatches.length}/4)`)
  fails++
}

for (const [, vendor, stamp] of vendorMatches) {
  const [y, m] = stamp.split('-').map(Number)
  const stampMonths = y * 12 + (m - 1)
  const age = nowMonths - stampMonths
  if (age > maxMonths) {
    console.log(`FAIL\t${vendor}\tlastVerified ${stamp} is ${age} months old (max ${maxMonths})`)
    fails++
  } else {
    console.log(`OK\t${vendor}\tverified ${stamp} (${Math.max(0, age)} mo ago)`)
  }
}

// 2. Partner platform map coverage + lifecycle stats
const partnerIds = new Set()
const lifecycleCounts = { current: 0, superseded: 0, eos: 0, upcoming: 0 }

for (const file of ['cisco.ts', 'logitech.ts', 'poly.ts', 'poly-voice.ts', 'neat.ts']) {
  const src = readFileSync(join(root, 'src/data/vendors', file), 'utf8')
  const blocks = src.split(/\n\s*\{\s*\n\s*id:\s*'/).slice(1)
  for (const block of blocks) {
    const id = block.slice(0, block.indexOf("'"))
    if (file !== 'cisco.ts') partnerIds.add(id)
    const lc = block.match(/lifecycle:\s*'(current|superseded|eos|upcoming)'/)?.[1] ?? 'current'
    lifecycleCounts[lc]++
  }
}

const ppSrc = readFileSync(join(root, 'src/data/partnerPlatforms.ts'), 'utf8')
const ppIds = new Set(
  [...ppSrc.matchAll(/^\s+'([a-z0-9-]+)':\s*\{/gm)].map((m) => m[1]),
)

for (const id of partnerIds) {
  if (!ppIds.has(id)) {
    console.log(`FAIL\tpartnerPlatforms.ts\tmissing ${id}`)
    fails++
  }
}

for (const id of ppIds) {
  if (!partnerIds.has(id)) {
    console.log(`FAIL\tpartnerPlatforms.ts\torphan ${id}`)
    fails++
  }
}

console.log(
  `OK\t${ppIds.size} partner platform mappings · lifecycle: current=${lifecycleCounts.current}, superseded=${lifecycleCounts.superseded}, eos=${lifecycleCounts.eos}, upcoming=${lifecycleCounts.upcoming}`,
)

if (fails > 0) {
  console.error(`\n${fails} freshness/coverage failure(s)`)
  process.exit(1)
}
