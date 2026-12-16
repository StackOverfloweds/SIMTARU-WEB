import L from 'leaflet'

// Lapisan label berbasis data OpenStreetMap (Overpass API, tanpa API key).
// Menampilkan nama permukiman (desa/dusun/kelurahan), jalan, dan sungai/danau di atas layer tematik.
// Label berupa elemen DOM non-interaktif di pane label (pointer-events: none).

const DEFAULT_ENDPOINTS = [
  import.meta.env?.VITE_OVERPASS_URL,
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
].filter(Boolean)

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
  if (zoom >= 11) plan.push({ kind: 'places', cell: 0.2 })
  if (zoom >= 12) plan.push({ kind: 'water', cell: 0.2 })
  if (zoom >= 13 && zoom < 15) plan.push({ kind: 'roadsMajor', cell: 0.05 })
  if (zoom >= 15) plan.push({ kind: 'roadsAll', cell: 0.05 })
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

export const OsmLabelLayer = L.Layer.extend({
  options: {
    pane: 'overlayPane', theme: 'light', attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap contributors</a>',
    maxLabels: 260, debounceMs: 350, concurrency: 2, timeoutMs: 20000, failureLimit: 4, retryAfterMs: 60000,
  },

  initialize(options) {
    L.setOptions(this, options)
    this._entries = new Map() // key -> entry (semua label yang sudah diunduh)
    this._loaded = new Set() // `${kind}:${i}:${j}:${size}`
    this._inflight = new Set()
    this._failedAt = new Map()
    this._queue = []
    this._active = 0
    this._markers = new Map()
    this._failures = 0
    this._everSucceeded = false
    this._unavailable = false
  },

  onAdd(map) {
    this._map = map
    map.on('moveend', this._onMove, this)
    this._onMove()
  },

  onRemove(map) {
    map.off('moveend', this._onMove, this)
    clearTimeout(this._timer)
    this._queue = []
    this._markers.forEach(marker => marker.remove())
    this._markers.clear()
    this._map = null
  },

  _onMove() {
    this._layout()
    clearTimeout(this._timer)
    this._timer = setTimeout(() => this._refresh(), this.options.debounceMs)
  },

  _refresh() {
    const map = this._map
    if (!map) return
    const bounds = map.getBounds().pad(0.15)
    const box = { south: bounds.getSouth(), west: bounds.getWest(), north: bounds.getNorth(), east: bounds.getEast() }
    const wanted = []
    for (const { kind, cell } of fetchPlan(map.getZoom())) {
      for (const c of cellsForBounds(box, cell)) {
        const id = `${kind}:${c.i}:${c.j}:${c.size}`
        const failedAt = this._failedAt.get(id)
        if (this._loaded.has(id) || this._inflight.has(id) || (failedAt && Date.now() - failedAt < this.options.retryAfterMs)) continue
        wanted.push({ id, kind, cell: c })
      }
    }
    this._queue = wanted // antrean lama (area yang sudah ditinggalkan) dibuang
    this._pump()
  },

  _pump() {
    while (this._map && this._active < this.options.concurrency && this._queue.length) {
      const job = this._queue.shift()
      this._inflight.add(job.id)
      this._active += 1
      this._run(job).finally(() => { this._inflight.delete(job.id); this._active -= 1; this._pump() })
    }
  },

  async _run({ id, kind, cell }) {
    const query = buildQuery(kind, cell)
    const doFetch = this.options.fetchImpl || globalThis.fetch
    const endpoints = this.options.endpoints || DEFAULT_ENDPOINTS
    for (const url of endpoints) {
      const controller = typeof AbortController === 'function' ? new AbortController() : null
      const timer = controller ? setTimeout(() => controller.abort(), this.options.timeoutMs) : null
      try {
        const response = await doFetch(url, {
          method: 'POST', body: `data=${encodeURIComponent(query)}`, signal: controller?.signal,
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        })
        if (!response.ok) throw new Error(`HTTP ${response.status}`)
        const json = await response.json()
        normalizeElements(json.elements).forEach(entry => this._entries.set(entry.key, entry))
        this._loaded.add(id)
        this._failures = 0
        this._everSucceeded = true
        this._layout()
        return
      } catch (error) {
        this._lastError = error
      } finally {
        clearTimeout(timer)
      }
    }
    this._failedAt.set(id, Date.now())
    this._failures += 1
    if (!this._everSucceeded && !this._unavailable && this._failures >= this.options.failureLimit) {
      this._unavailable = true
      console.warn('[SIMTARU WebGIS] Label OpenStreetMap tidak dapat dimuat; memakai label cadangan.', this._lastError)
      this.fire('unavailable')
    }
  },

  _layout() {
    const map = this._map
    if (!map) return
    const zoom = map.getZoom()
    const size = map.getSize()
    const bounds = map.getBounds().pad(0.1)
    const candidates = []
    this._entries.forEach(entry => {
      if (entry.min <= zoom && bounds.contains([entry.lat, entry.lng])) candidates.push(entry)
    })
    const chosen = selectLabels(candidates, {
      project: entry => map.latLngToContainerPoint([entry.lat, entry.lng]),
      width: size.x, height: size.y, max: this.options.maxLabels,
    })
    const keep = new Set(chosen.map(({ entry }) => entry.key))
    this._markers.forEach((marker, key) => { if (!keep.has(key)) { marker.remove(); this._markers.delete(key) } })
    for (const { entry } of chosen) {
      if (this._markers.has(entry.key)) continue
      const icon = L.divIcon({
        className: `simtaru-osm-label is-${entry.kind} is-${this.options.theme}`,
        html: `<span style="font-size:${entry.size}px">${escapeHtml(entry.name)}</span>`,
        iconSize: [0, 0],
      })
      const marker = L.marker([entry.lat, entry.lng], { pane: this.options.pane, icon, interactive: false, keyboard: false })
      marker.addTo(map)
      this._markers.set(entry.key, marker)
    }
  },
})

export const createOsmLabelLayer = options => new OsmLabelLayer(options)
