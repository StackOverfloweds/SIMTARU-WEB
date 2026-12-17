// Data & logika murni label OSM (tanpa Leaflet) agar bisa dipakai juga oleh skrip Node dan uji.

// rank kecil = prioritas tinggi saat label bertabrakan
const PLACE = {
  city: { rank: 1, min: 8, size: 15 }, town: { rank: 2, min: 9, size: 14 },
  village: { rank: 3, min: 11, size: 13 }, suburb: { rank: 3, min: 12, size: 12.5 },
  hamlet: { rank: 4, min: 12, size: 12 }, quarter: { rank: 4, min: 13, size: 11.5 },
  neighbourhood: { rank: 4, min: 13, size: 11.5 }, locality: { rank: 5, min: 14, size: 11 },
  isolated_dwelling: { rank: 5, min: 15, size: 10.5 },
}
const ROAD = {
  motorway: { rank: 6, min: 12, size: 11.5 }, trunk: { rank: 6, min: 12, size: 11.5 },
  primary: { rank: 6, min: 13, size: 11.5 }, secondary: { rank: 7, min: 13, size: 11 },
  tertiary: { rank: 7, min: 14, size: 11 }, unclassified: { rank: 8, min: 15, size: 10.5 },
  residential: { rank: 8, min: 15, size: 10.5 }, living_street: { rank: 8, min: 15, size: 10.5 },
  road: { rank: 9, min: 16, size: 10 }, service: { rank: 9, min: 16, size: 10 }, track: { rank: 9, min: 16, size: 10 },
}
const MAJOR_ROADS = ['motorway', 'trunk', 'primary', 'secondary', 'tertiary']
const WATER = {
  river: { rank: 7, min: 11, size: 11.5 }, canal: { rank: 8, min: 14, size: 10.5 },
  stream: { rank: 9, min: 14, size: 10.5 }, lake: { rank: 7, min: 12, size: 11.5 },
}

/** Info peringkat/zoom/ukuran untuk pasangan (jenis, kelas); null bila kelas tidak dikenal. */
export function labelInfo(kind, cls) {
  const table = kind === 'place' ? PLACE : kind === 'road' ? ROAD : WATER
  if (table[cls]) return { ...table[cls] }
  if (kind === 'place' && cls === 'residential-area') return { rank: 5, min: 14, size: 10.5 }
  return null
}

export function escapeHtml(text) {
  return String(text).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]))
}

/** Klasifikasi elemen Overpass -> { kind, cls, rank, min, size } atau null bila bukan label yang diinginkan. */
export function classifyTags(tags = {}) {
  if (!tags.name) return null
  if (tags.place && PLACE[tags.place]) return { kind: 'place', cls: tags.place, ...PLACE[tags.place] }
  if (tags.highway && ROAD[tags.highway]) return { kind: 'road', cls: tags.highway, ...ROAD[tags.highway] }
  if (tags.waterway && WATER[tags.waterway]) return { kind: 'water', cls: tags.waterway, ...WATER[tags.waterway] }
  if (tags.natural === 'water') return { kind: 'water', cls: 'lake', ...WATER.lake }
  if (tags.landuse === 'residential') return { kind: 'place', cls: 'residential-area', rank: 5, min: 14, size: 10.5 }
  return null
}

// Jenis permintaan per zoom. Ukuran sel menjaga jumlah request tetap kecil dan dapat di-cache.
export function fetchPlan(zoom) {
  const plan = []
  if (zoom >= 11) plan.push({ kind: 'places', cell: 0.5 })
  if (zoom >= 12) plan.push({ kind: 'water', cell: 0.5 })
  if (zoom >= 13 && zoom < 15) plan.push({ kind: 'roadsMajor', cell: 0.1 })
  if (zoom >= 15) plan.push({ kind: 'roadsAll', cell: 0.1 })
  return plan
}

export function cellsForBounds({ south, west, north, east }, size, maxCells = 30) {
  const cells = []
  const i0 = Math.floor(west / size); const i1 = Math.floor(east / size)
  const j0 = Math.floor(south / size); const j1 = Math.floor(north / size)
  for (let i = i0; i <= i1; i += 1) for (let j = j0; j <= j1; j += 1) cells.push({ i, j, size })
  if (cells.length <= maxCells) return cells
  const ci = (i0 + i1) / 2; const cj = (j0 + j1) / 2
  return cells.sort((a, b) => (Math.hypot(a.i - ci, a.j - cj) - Math.hypot(b.i - ci, b.j - cj))).slice(0, maxCells)
}

const cellBox = ({ i, j, size }) => [j * size, i * size, (j + 1) * size, (i + 1) * size] // s, w, n, e
const fmt = n => Number(n.toFixed(5))

export function buildQuery(kind, cell) {
  const [s, w, n, e] = cellBox(cell).map(fmt)
  const box = `(${s},${w},${n},${e})`
  const head = '[out:json][timeout:25];('
  let body = ''
  if (kind === 'places') {
    body = `nwr["place"~"^(${Object.keys(PLACE).join('|')})$"]["name"]${box};nwr["landuse"="residential"]["name"]${box};`
    return `${head}${body});out tags center qt 900;`
  }
  if (kind === 'water') {
    body = `nwr["waterway"~"^(river|canal|stream)$"]["name"]${box};nwr["natural"="water"]["name"]${box};`
    return `${head}${body});out tags center qt 500;`
  }
  const classes = kind === 'roadsMajor' ? MAJOR_ROADS : Object.keys(ROAD)
  body = `way["highway"~"^(${classes.join('|')})$"]["name"]${box};`
  return `${head}${body});out tags center qt 900;`
}

export function normalizeElements(elements = []) {
  const out = []
  for (const el of elements) {
    const info = classifyTags(el.tags)
    if (!info) continue
    const lat = el.lat ?? el.center?.lat
    const lng = el.lon ?? el.center?.lon
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue
    out.push({ key: `${el.type}${el.id}`, name: String(el.tags.name).trim(), lat, lng, ...info })
  }
  return out
}

const overlaps = (a, b) => a.x1 < b.x2 && a.x2 > b.x1 && a.y1 < b.y2 && a.y2 > b.y1

/**
 * Memilih label yang ditampilkan: urut prioritas, tanpa tumpang tindih, dan tanpa
 * pengulangan nama yang sama berdekatan. Fungsi murni (dapat diuji tanpa peta).
 */
export function selectLabels(candidates, { project, width, height, max = 260, pad = 30 }) {
  const sorted = [...candidates].sort((a, b) => a.rank - b.rank || a.name.length - b.name.length).slice(0, 3000)
  const rects = []
  const chosen = []
  const sameName = new Map()
  for (const entry of sorted) {
    if (chosen.length >= max) break
    const p = project(entry)
    if (p.x < -pad || p.y < -pad || p.x > width + pad || p.y > height + pad) continue
    const w = entry.name.length * entry.size * 0.58 + 10
    const h = entry.size + 6
    const rect = { x1: p.x - w / 2, y1: p.y - h / 2, x2: p.x + w / 2, y2: p.y + h / 2 }
    if (rects.some(r => overlaps(r, rect))) continue
    const minGap = entry.kind === 'place' ? 60 : 280
    const previous = sameName.get(entry.name.toLowerCase()) || []
    if (previous.some(q => Math.hypot(q.x - p.x, q.y - p.y) < minGap)) continue
    previous.push(p); sameName.set(entry.name.toLowerCase(), previous)
    rects.push(rect)
    chosen.push({ entry, point: p })
  }
  return chosen
}

// ---- Format ringkas (cache browser & file statis): [lat, lng, nama, jenis, kelas] ----
const KIND_CODE = { place: 'p', road: 'r', water: 'w' }
const CODE_KIND = { p: 'place', r: 'road', w: 'water' }

export function toCompact(entry) {
  return [Number(entry.lat.toFixed(5)), Number(entry.lng.toFixed(5)), entry.name, KIND_CODE[entry.kind], entry.cls]
}

export function fromCompact(row) {
  if (!Array.isArray(row) || row.length < 5) return null
  const [lat, lng, name, code, cls] = row
  const kind = CODE_KIND[code]
  if (!kind || !name || !Number.isFinite(lat) || !Number.isFinite(lng)) return null
  const info = labelInfo(kind, cls)
  if (!info) return null
  return { key: `${String(name).toLowerCase()}|${lat.toFixed(4)}|${lng.toFixed(4)}`, name: String(name), lat, lng, kind, cls, ...info }
}
