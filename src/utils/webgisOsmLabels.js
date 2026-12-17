import L from 'leaflet'
import {
  buildQuery, cellsForBounds, escapeHtml, fetchPlan, fromCompact, normalizeElements, selectLabels, toCompact,
} from './webgisOsmData.js'
import { decodeLabelTile, tilesForBounds } from './webgisVectorTiles.js'

export * from './webgisOsmData.js'

// Lapisan label nama permukiman, jalan, dan sungai di atas layer tematik (pane label, tanpa pointer).
//
// Sumber data, berurutan:
//   1. File statis opsional melalui VITE_STATIC_OSM_LABELS_URL bila sudah dibuat dan dipasang.
//      Tanpa konfigurasi ini, file statis dilewati sehingga tidak ada request 404.
//   2. Tile vektor OpenFreeMap (data OSM, skema OpenMapTiles, tanpa API key, lewat CDN): sumber utama saat berjalan.
//   3. Overpass API: cadangan terakhir bila tile vektor tidak terjangkau (server publiknya sering 502/timeout).

const DEFAULT_ENDPOINTS = [
  import.meta.env?.VITE_OVERPASS_URL,
  'https://overpass-api.de/api/interpreter',
  'https://overpass.private.coffee/api/interpreter',
  'https://overpass.osm.jp/api/interpreter',
].filter(Boolean)
const DEFAULT_TILEJSON = import.meta.env?.VITE_VECTOR_TILEJSON || 'https://tiles.openfreemap.org/planet'

// File statis bersifat opsional. Aktifkan hanya jika file JSON benar-benar sudah
// dibuat dan tersedia melalui public/data atau URL same-origin yang dikonfigurasi.
export const DEFAULT_STATIC_LABELS_URL = import.meta.env?.VITE_STATIC_OSM_LABELS_URL || null
const CACHE_PREFIX = 'simtaru:osmlabels:v2:'
const CACHE_TTL_MS = 7 * 24 * 3600 * 1000

function readCache(id) {
  try {
    const raw = globalThis.localStorage?.getItem(CACHE_PREFIX + id)
    if (!raw) return null
    const { t, rows } = JSON.parse(raw)
    if (!Array.isArray(rows) || Date.now() - t > CACHE_TTL_MS) return null
    return rows
  } catch { return null }
}

function writeCache(id, rows) {
  try {
    globalThis.localStorage?.setItem(CACHE_PREFIX + id, JSON.stringify({ t: Date.now(), rows }))
  } catch {
    // Kuota penuh: buang cache label lama sekali, lalu lanjut tanpa cache.
    try {
      const storage = globalThis.localStorage
      Object.keys(storage).filter(key => key.startsWith(CACHE_PREFIX)).forEach(key => storage.removeItem(key))
    } catch { /* abaikan */ }
  }
}

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms))

export const OsmLabelLayer = L.Layer.extend({
  options: {
    pane: 'overlayPane', theme: 'light', staticUrl: DEFAULT_STATIC_LABELS_URL,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap contributors</a> &middot; <a href="https://openfreemap.org" target="_blank" rel="noopener">OpenFreeMap</a>',
    vectorTiles: true, tileJsonUrl: DEFAULT_TILEJSON, concurrencyVt: 6,
    maxLabels: 260, debounceMs: 350, concurrency: 1, minGapMs: 400, timeoutMs: 30000, failureLimit: 4, retryAfterMs: 60000,
  },

  initialize(options) {
    L.setOptions(this, options)
    this._entries = new Map() // key -> entry
    this._loaded = new Set() // `${kind}:${i}:${j}:${size}`
    this._inflight = new Set()
    this._failedAt = new Map()
    this._queue = []
    this._active = 0
    this._activeBy = { vt: 0, op: 0 }
    this._vtOff = !this.options.vectorTiles
    this._vtOk = false
    this._vtFailures = 0
    this._vtTemplatePromise = null
    this._deadEndpoints = new Set()
    this._markers = new Map()
    this._failures = 0
    this._everSucceeded = false
    this._unavailable = false
    this._staticBox = null
    this._status = 'idle'
    this._lastRequestAt = 0
  },

  /** 'idle' | 'loading' | 'ready' | 'error' */
  getStatus() { return this._status },
  getLabelCount() { return this._markers.size },

  // Idle: 'error' bila permintaan gagal dan belum ada satu pun nama yang termuat; selain itu 'ready'.
  _idleStatus() {
    return this._unavailable || (this._failures > 0 && this._entries.size === 0) ? 'error' : 'ready'
  },

  _setStatus(status) {
    if (status === this._status) return
    this._status = status
    this.fire('status', { status })
  },

  onAdd(map) {
    this._map = map
    map.on('moveend', this._onMove, this)
    this._loadStatic().finally(() => this._onMove())
  },

  onRemove(map) {
    map.off('moveend', this._onMove, this)
    clearTimeout(this._timer)
    this._queue = []
    this._markers.forEach(marker => marker.remove())
    this._markers.clear()
    this._map = null
  },

  /** Mencoba lagi setelah kegagalan (dipanggil tombol "Coba lagi"). */
  retry() {
    this._failedAt.clear()
    this._failures = 0
    this._unavailable = false
    this._vtOff = !this.options.vectorTiles
    this._vtFailures = 0
    this._vtTemplatePromise = null
    this._deadEndpoints.clear()
    this._setStatus('idle')
    this._onMove()
  },

  async _loadStatic() {
    const url = this.options.staticUrl
    if (!url || this._staticTried) return
    this._staticTried = true
    try {
      const doFetch = this.options.fetchImpl || globalThis.fetch
      const response = await doFetch(url, { headers: { Accept: 'application/json' } })
      if (!response.ok) return
      const data = await response.json() // SPA fallback (index.html) gagal di sini dan diabaikan
      if (!Array.isArray(data?.items) || !Array.isArray(data?.bbox)) return
      for (const row of data.items) {
        const entry = fromCompact(row)
        if (entry) this._entries.set(entry.key, entry)
      }
      this._staticBox = data.bbox // [south, west, north, east]
      this._everSucceeded = true
    } catch { /* file statis tidak ada: pakai Overpass */ }
  },

  _insideStatic(cell) {
    const box = this._staticBox
    if (!box) return false
    const [s, w, n, e] = [cell.j * cell.size, cell.i * cell.size, (cell.j + 1) * cell.size, (cell.i + 1) * cell.size]
    return s >= box[0] && w >= box[1] && n <= box[2] && e <= box[3]
  },

  _onMove() {
    this._layout()
    clearTimeout(this._timer)
    this._timer = setTimeout(() => this._refresh(), this.options.debounceMs)
  },

  _tileInsideStatic(z, x, y) {
    const box = this._staticBox
    if (!box) return false
    const n = 2 ** z
    const west = (x / n) * 360 - 180; const east = ((x + 1) / n) * 360 - 180
    const lat = t => (Math.atan(Math.sinh(Math.PI * (1 - (2 * t) / n))) * 180) / Math.PI
    return lat(y + 1) >= box[0] && west >= box[1] && lat(y) <= box[2] && east <= box[3]
  },

  _recentlyFailed(id) {
    const failedAt = this._failedAt.get(id)
    return Boolean(failedAt) && Date.now() - failedAt < this.options.retryAfterMs
  },

  _refresh() {
    const map = this._map
    if (!map) return
    const zoom = map.getZoom()
    const bounds = map.getBounds().pad(0.15)
    const box = { south: bounds.getSouth(), west: bounds.getWest(), north: bounds.getNorth(), east: bounds.getEast() }
    const wanted = []
    if (!this._vtOff) {
      // Sumber utama: tile vektor. Zoom tile mengikuti zoom peta (11..14; data tersedia sampai 14).
      if (zoom >= 11) {
        const z = Math.min(14, Math.round(zoom))
        for (const { x, y } of tilesForBounds(box, z)) {
          const id = `vt:${z}:${x}:${y}`
          if (this._loaded.has(id) || this._inflight.has(id) || this._recentlyFailed(id) || this._tileInsideStatic(z, x, y)) continue
          wanted.push({ type: 'vt', id, z, x, y })
        }
      }
    } else {
      for (const { kind, cell } of fetchPlan(zoom)) {
        for (const c of cellsForBounds(box, cell)) {
          const id = `${kind}:${c.i}:${c.j}:${c.size}`
          if (this._loaded.has(id) || this._inflight.has(id) || this._insideStatic(c)) continue
          const cached = readCache(id)
          if (cached) {
            cached.forEach(row => { const entry = fromCompact(row); if (entry) this._entries.set(entry.key, entry) })
            this._loaded.add(id)
            continue
          }
          if (this._recentlyFailed(id)) continue
          wanted.push({ type: 'op', id, kind, cell: c })
        }
      }
    }
    this._queue = wanted // antrean lama (area yang sudah ditinggalkan) dibuang
    this._layout()
    if (wanted.length) this._setStatus('loading')
    else if (!this._active) this._setStatus(this._idleStatus())
    this._pump()
  },

  _limit(type) { return type === 'vt' ? this.options.concurrencyVt : this.options.concurrency },

  _pump() {
    if (!this._map) return
    for (let i = 0; i < this._queue.length;) {
      const job = this._queue[i]
      if (this._activeBy[job.type] >= this._limit(job.type)) { i += 1; continue }
      this._queue.splice(i, 1)
      this._inflight.add(job.id)
      this._active += 1
      this._activeBy[job.type] += 1
      const work = job.type === 'vt' ? this._runTile(job) : this._runOverpass(job)
      work.finally(() => {
        this._inflight.delete(job.id)
        this._active -= 1
        this._activeBy[job.type] -= 1
        if (!this._queue.length && !this._active) this._setStatus(this._idleStatus())
        this._pump()
      })
    }
  },

  _disableVectorTiles(error) {
    this._vtOff = true
    this._lastError = error
    this._queue = this._queue.filter(job => job.type !== 'vt')
    console.warn('[SIMTARU WebGIS] Tile vektor nama tempat tidak terjangkau; mencoba Overpass.', error)
    setTimeout(() => this._refresh(), 0) // rencanakan ulang memakai Overpass
  },

  async _vtTemplate() {
    if (!this._vtTemplatePromise) {
      const doFetch = this.options.fetchImpl || globalThis.fetch
      this._vtTemplatePromise = (async () => {
        const response = await doFetch(this.options.tileJsonUrl)
        if (!response.ok) throw new Error(`TileJSON HTTP ${response.status}`)
        const json = await response.json()
        const template = json?.tiles?.[0]
        if (typeof template !== 'string') throw new Error('TileJSON tidak memuat alamat tile')
        return template
      })().catch(error => { this._vtTemplatePromise = null; throw error })
    }
    return this._vtTemplatePromise
  },

  async _runTile({ id, z, x, y }) {
    let template
    try { template = await this._vtTemplate() } catch (error) { this._disableVectorTiles(error); return }
    const doFetch = this.options.fetchImpl || globalThis.fetch
    const controller = typeof AbortController === 'function' ? new AbortController() : null
    const timer = controller ? setTimeout(() => controller.abort(), this.options.timeoutMs) : null
    try {
      const response = await doFetch(template.replace('{z}', z).replace('{x}', x).replace('{y}', y), { signal: controller?.signal })
      if (response.status === 404 || response.status === 204) { this._loaded.add(id); return } // tile kosong (mis. laut)
      if (!response.ok) throw new Error(`HTTP ${response.status}`)
      const found = decodeLabelTile(await response.arrayBuffer(), z, x, y)
      found.forEach(entry => this._entries.set(entry.key, entry))
      this._loaded.add(id)
      this._failures = 0
      this._vtFailures = 0
      this._vtOk = true
      this._unavailable = false
      this._everSucceeded = true
      this._layout()
    } catch (error) {
      this._lastError = error
      this._failedAt.set(id, Date.now())
      this._failures += 1
      this._vtFailures += 1
      if (!this._vtOk && this._vtFailures >= 3) this._disableVectorTiles(error)
    } finally {
      clearTimeout(timer)
    }
  },

  async _runOverpass({ id, kind, cell }) {
    const wait = this._lastRequestAt + this.options.minGapMs - Date.now()
    if (wait > 0) await sleep(wait) // Overpass publik membatasi permintaan beruntun
    this._lastRequestAt = Date.now()
    const query = buildQuery(kind, cell)
    const doFetch = this.options.fetchImpl || globalThis.fetch
    const endpoints = (this.options.endpoints || DEFAULT_ENDPOINTS).filter(url => !this._deadEndpoints.has(url))
    const problems = []
    for (const url of endpoints) {
      const controller = typeof AbortController === 'function' ? new AbortController() : null
      const timer = controller ? setTimeout(() => controller.abort(), this.options.timeoutMs) : null
      try {
        const response = await doFetch(url, {
          method: 'POST', body: `data=${encodeURIComponent(query)}`, signal: controller?.signal,
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        })
        if (!response.ok) throw new Error(`HTTP ${response.status}`)
        const json = await response.json() // halaman error HTML/XML gagal di sini
        // Overpass kadang membalas 200 dengan "runtime error" (timeout/memori); jangan di-cache sebagai kosong.
        if (/runtime error|timed out|out of memory/i.test(json?.remark || '')) throw new Error(`Overpass: ${json.remark}`)
        const found = normalizeElements(json.elements)
        found.forEach(entry => this._entries.set(entry.key, entry))
        writeCache(id, found.map(toCompact))
        this._loaded.add(id)
        this._failures = 0
        this._unavailable = false
        this._everSucceeded = true
        this._layout()
        return
      } catch (error) {
        // Nama domain tidak ditemukan / jaringan putus: jangan coba endpoint ini lagi pada sesi ini.
        if (error instanceof TypeError) this._deadEndpoints.add(url)
        problems.push(`${url} -> ${error.message}`)
        this._lastError = new Error(problems.join('; '))
      } finally {
        clearTimeout(timer)
      }
    }
    this._failedAt.set(id, Date.now())
    this._failures += 1
    if (!this._everSucceeded && !this._unavailable && this._failures >= this.options.failureLimit) {
      this._unavailable = true
      console.warn('[SIMTARU WebGIS] Nama tempat tidak dapat dimuat dari tile vektor maupun Overpass.', this._lastError)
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
    const chosen = selectLabelsFor(map, candidates, size, this.options.maxLabels)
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

function selectLabelsFor(map, candidates, size, max) {
  return selectLabels(candidates, {
    project: entry => map.latLngToContainerPoint([entry.lat, entry.lng]),
    width: size.x, height: size.y, max,
  })
}

export const createOsmLabelLayer = options => new OsmLabelLayer(options)
