#!/usr/bin/env node
/* The real pixel size of every image the site hands a link preview.

   The video pages take their picture from YouTube and its size is recorded in
   scripts/og-image-variants.json. The rest of the site uses a handful of local
   images — the site card, the quiz card and four English/Arabic topic cards — and
   the pages that use them did not say how big they are, so a preview had to
   download the picture before it knew (idea 263).

   This reads each JPEG/PNG header directly (no dependency, so it runs in CI) and
   writes scripts/og-card-sizes.json. Run it after adding or replacing a card:
     node scripts/og-card-sizes.mjs */
import fs from 'node:fs'
import path from 'node:path'

const OUT = 'scripts/og-card-sizes.json'
const ROOTS = ['public']

function pngSize(buffer) {
  // IHDR is the first chunk: 8-byte signature, 4-byte length, "IHDR", then width/height.
  if (buffer.length < 24 || buffer.toString('ascii', 12, 16) !== 'IHDR') return null
  return { width: buffer.readUInt32BE(16), height: buffer.readUInt32BE(20) }
}

function jpegSize(buffer) {
  if (buffer[0] !== 0xff || buffer[1] !== 0xd8) return null
  let offset = 2
  while (offset + 9 < buffer.length) {
    if (buffer[offset] !== 0xff) { offset++; continue }
    const marker = buffer[offset + 1]
    // SOF0..SOF15 carry the frame size; C4, C8 and CC are not frame headers.
    if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
      return { height: buffer.readUInt16BE(offset + 5), width: buffer.readUInt16BE(offset + 7) }
    }
    const length = buffer.readUInt16BE(offset + 2)
    if (!length) return null
    offset += 2 + length
  }
  return null
}

const sizes = {}
for (const root of ROOTS) {
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name)
      if (entry.isDirectory()) { walk(full); continue }
      if (!/\.(jpe?g|png)$/i.test(entry.name)) continue
      const buffer = fs.readFileSync(full)
      const size = entry.name.toLowerCase().endsWith('.png') ? pngSize(buffer) : jpegSize(buffer)
      if (!size) continue
      sizes['/' + path.relative(root, full).split(path.sep).join('/')] = size
    }
  }
  walk(root)
}

const sorted = Object.fromEntries(Object.keys(sizes).sort().map((key) => [key, sizes[key]]))
fs.writeFileSync(OUT, JSON.stringify(sorted, null, 2) + '\n')
console.log(`og card sizes: ${Object.keys(sorted).length} image(s) → ${OUT}`)
for (const key of ['/og.jpg', '/og-quiz.jpg']) {
  if (sorted[key]) console.log(`  ${key}: ${sorted[key].width}×${sorted[key].height}`)
}
