#!/usr/bin/env node
// Membuat file label statis (nama permukiman, jalan, sungai/danau) dari OpenStreetMap untuk Kutai Barat.
// Jalankan SEKALI (dan ulangi bila ingin memperbarui):   npm run labels:build
// Hasil: public/data/osm-labels-kutai-barat.json  -> disajikan dari server SIMTARU sendiri,
// sehingga peta publik tidak perlu memanggil Overpass setiap kali dibuka.
//
// Opsi:  --bbox=south,west,north,east   (bawaan: seluruh Kabupaten Kutai Barat + margin)
//        --out=path/file.json            --roads=all|major      --endpoint=https://.../api/interpreter
import { writeFileSync, mkdirSync } from 'node:fs'
import { dirname } from 'node:path'
import { buildQuery, cellsForBounds, normalizeElements, toCompact } from '../src/utils/webgisOsmData.js'

const args = Object.fromEntries(process.argv.slice(2).map(a => a.replace(/^--/, '').split('=')))
const bbox = (args.bbox || '-1.7,113.6,0.8,116.8').split(',').map(Number) // S, W, N, E
const out = args.out || 'public/data/osm-labels-kutai-barat.json'
const roads = args.roads === 'major' ? 'roadsMajor' : 'roadsAll'
const endpoints = args.endpoint ? [args.endpoint] : ['https://overpass-api.de/api/interpreter', 'https://overpass.private.coffee/api/interpreter', 'https://overpass.osm.jp/api/interpreter']
const sleep = ms => new Promise(r => setTimeout(r, ms))

async function query(text) {
  for (let attempt = 0; attempt < 4; attempt += 1) {
    for (const url of endpoints) {
      try {
        const response = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: `data=${encodeURIComponent(text)}` })
        if (!response.ok) { console.warn(`  ${url} -> HTTP ${response.status}`); continue }
        const json = await response.json() // halaman error HTML/XML melempar di sini
        if (/runtime error|timed out|out of memory/i.test(json.remark || '')) { console.warn(`  ${url} -> ${json.remark}`); continue }
        return json.elements || []
      } catch (error) { console.warn(`  ${url} -> ${error.message}`) }
    }
    await sleep(5000 * (attempt + 1))
  }
  throw new Error('Overpass tidak dapat dijangkau setelah beberapa percobaan')
}

const [south, west, north, east] = bbox
const cells = cellsForBounds({ south, west, north, east }, 0.5, 1000)
const entries = new Map()
let step = 0
const total = cells.length * 3
for (const cell of cells) {
  for (const kind of ['places', 'water', roads]) {
    step += 1
    process.stdout.write(`[${step}/${total}] ${kind} sel ${cell.i},${cell.j} ... `)
    const found = normalizeElements(await query(buildQuery(kind, cell)))
    found.forEach(entry => entries.set(`${entry.kind}|${entry.name.toLowerCase()}|${entry.lat.toFixed(4)}|${entry.lng.toFixed(4)}`, entry))
    console.log(`${found.length} nama`)
    await sleep(1500) // sopan terhadap server Overpass publik
  }
}
const items = [...entries.values()].map(toCompact)
mkdirSync(dirname(out), { recursive: true })
writeFileSync(out, JSON.stringify({ version: 1, generated: new Date().toISOString(), source: 'OpenStreetMap contributors (ODbL)', bbox: [south, west, north, east], items }))
console.log(`\nSelesai: ${items.length} nama -> ${out}`)
