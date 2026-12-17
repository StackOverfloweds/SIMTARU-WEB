import { PbfReader } from 'pbf'
import { VectorTile } from '@mapbox/vector-tile'
import { labelInfo } from './webgisOsmData.js'

// Dekoder tile vektor (skema OpenMapTiles, mis. OpenFreeMap) khusus untuk label nama tempat.
// Hanya membaca nama permukiman, jalan, dan perairan; tidak ada mesin peta kedua.

// kelas OpenMapTiles -> kelas label internal
const ROAD_CLASS = { motorway: 'motorway', trunk: 'trunk', primary: 'primary', secondary: 'secondary', tertiary: 'tertiary', minor: 'residential', service: 'service', track: 'track' }
const WATERWAY_CLASS = { river: 'river', canal: 'canal', stream: 'stream' }
const WATER_NAME_CLASS = { lake: 'lake', river: 'river' }

export const lonToTileX = (lon, z) => Math.floor(((lon + 180) / 360) * 2 ** z)
export const latToTileY = (lat, z) => {
  const rad = (lat * Math.PI) / 180
  return Math.floor(((1 - Math.log(Math.tan(rad) + 1 / Math.cos(rad)) / Math.PI) / 2) * 2 ** z)
}

/** Daftar tile {x,y} yang menutupi bounds pada zoom z, terdekat dari pusat lebih dulu, maksimal `max`. */
export function tilesForBounds({ south, west, north, east }, z, max = 40) {
  const n = 2 ** z
  const clamp = v => Math.min(n - 1, Math.max(0, v))
  const x0 = clamp(lonToTileX(west, z)); const x1 = clamp(lonToTileX(east, z))
  const y0 = clamp(latToTileY(north, z)); const y1 = clamp(latToTileY(south, z))
  const tiles = []
  for (let x = x0; x <= x1; x += 1) for (let y = y0; y <= y1; y += 1) tiles.push({ x, y })
  if (tiles.length <= max) return tiles
  const cx = (x0 + x1) / 2; const cy = (y0 + y1) / 2
  return tiles.sort((a, b) => Math.hypot(a.x - cx, a.y - cy) - Math.hypot(b.x - cx, b.y - cy)).slice(0, max)
}

// Titik di tengah panjang garis (bagian terpanjang bila MultiLineString).
export function lineMidpoint(geometry) {
  const parts = geometry.type === 'MultiLineString' ? geometry.coordinates : [geometry.coordinates]
  let best = null
  let bestLength = -1
  for (const part of parts) {
    let length = 0
    for (let i = 1; i < part.length; i += 1) length += Math.hypot(part[i][0] - part[i - 1][0], part[i][1] - part[i - 1][1])
    if (length > bestLength) { best = part; bestLength = length }
  }
  if (!best || best.length === 0) return null
  if (best.length === 1 || bestLength === 0) return { lng: best[0][0], lat: best[0][1] }
  let walked = 0
  const half = bestLength / 2
  for (let i = 1; i < best.length; i += 1) {
    const seg = Math.hypot(best[i][0] - best[i - 1][0], best[i][1] - best[i - 1][1])
    if (walked + seg >= half) {
      const t = seg === 0 ? 0 : (half - walked) / seg
      return { lng: best[i - 1][0] + (best[i][0] - best[i - 1][0]) * t, lat: best[i - 1][1] + (best[i][1] - best[i - 1][1]) * t }
    }
    walked += seg
  }
  const last = best[best.length - 1]
  return { lng: last[0], lat: last[1] }
}

function position(geometry) {
  if (!geometry) return null
  if (geometry.type === 'Point') return { lng: geometry.coordinates[0], lat: geometry.coordinates[1] }
  if (geometry.type === 'MultiPoint') return { lng: geometry.coordinates[0][0], lat: geometry.coordinates[0][1] }
  if (geometry.type === 'LineString' || geometry.type === 'MultiLineString') return lineMidpoint(geometry)
  return null
}

const LAYERS = [
  { name: 'place', kind: 'place', map: cls => cls },
  { name: 'transportation_name', kind: 'road', map: cls => ROAD_CLASS[cls] },
  { name: 'waterway', kind: 'water', map: cls => WATERWAY_CLASS[cls] },
  { name: 'water_name', kind: 'water', map: cls => WATER_NAME_CLASS[cls] },
]

/** Membaca tile (ArrayBuffer/Uint8Array) dan mengembalikan entri label siap pakai. */
export function decodeLabelTile(buffer, z, x, y) {
  const tile = new VectorTile(new PbfReader(buffer))
  const out = []
  for (const spec of LAYERS) {
    const layer = tile.layers[spec.name]
    if (!layer) continue
    for (let i = 0; i < layer.length; i += 1) {
      const feature = layer.feature(i)
      const props = feature.properties || {}
      const name = String(props.name || props['name:latin'] || props.name_en || '').trim()
      if (!name) continue
      const cls = spec.map(String(props.class || ''))
      const info = cls ? labelInfo(spec.kind, cls) : null
      if (!info) continue
      const at = position(feature.toGeoJSON(x, y, z).geometry)
      if (!at || !Number.isFinite(at.lat) || !Number.isFinite(at.lng)) continue
      out.push({ key: `${spec.kind}|${name.toLowerCase()}|${at.lat.toFixed(4)}|${at.lng.toFixed(4)}`, name, lat: at.lat, lng: at.lng, kind: spec.kind, cls, ...info })
    }
  }
  return out
}
