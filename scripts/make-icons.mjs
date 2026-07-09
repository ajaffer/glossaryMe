// Generates the extension's PNG icons from a vector design (no fonts — all shapes, so it rasterizes
// reliably). Run with `npm run icons`. Output goes to public/icons/ which Vite copies into dist/.

import sharp from 'sharp'
import { mkdirSync, writeFileSync } from 'node:fs'

// A glossary "entry": a card with a highlighted term (amber) over two definition lines, on accent blue.
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="0 0 128 128">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#6ea8fe"/>
      <stop offset="1" stop-color="#3b6fd1"/>
    </linearGradient>
  </defs>
  <rect width="128" height="128" rx="28" fill="url(#bg)"/>
  <rect x="33" y="27" width="62" height="74" rx="9" fill="#ffffff"/>
  <rect x="44" y="41" width="40" height="12" rx="6" fill="#ffc400"/>
  <rect x="44" y="63" width="40" height="7" rx="3.5" fill="#c7ced9"/>
  <rect x="44" y="77" width="26" height="7" rx="3.5" fill="#c7ced9"/>
</svg>`

const dir = 'src/public/icons'
mkdirSync(dir, { recursive: true })
writeFileSync(`${dir}/icon.svg`, svg)

for (const size of [16, 32, 48, 128]) {
  await sharp(Buffer.from(svg)).resize(size, size).png().toFile(`${dir}/icon-${size}.png`)
  console.log(`wrote ${dir}/icon-${size}.png`)
}
