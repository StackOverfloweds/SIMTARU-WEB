// Membuat tile vektor (MVT) dari GeoJSON untuk pengujian, memakai geojson-vt + vt-pbf.
import GeoJSONVT from 'geojson-vt'
import vtpbf from 'vt-pbf'

export const lonToX = (lon, z) => Math.floor(((lon + 180) / 360) * 2 ** z)
export const latToY = (lat, z) => { const r = (lat * Math.PI) / 180; return Math.floor(((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * 2 ** z) }

const pt = (lng, lat, properties) => ({ type: 'Feature', properties, geometry: { type: 'Point', coordinates: [lng, lat] } })
const line = (coords, properties) => ({ type: 'Feature', properties, geometry: { type: 'LineString', coordinates: coords } })

// Data contoh bergaya OpenMapTiles di sekitar (lat, lng)
export function sampleLayers(lat, lng) {
  return {
    place: [
      pt(lng, lat, { name: 'Kampung Sendawar', class: 'village' }),
      pt(lng + 0.004, lat + 0.003, { name: 'Dusun Mawar', class: 'hamlet' }),
      pt(lng, lat + 0.001, { class: 'village' }), // tanpa nama -> dilewati
      pt(lng, lat - 0.001, { name: 'Indonesia', class: 'country' }), // kelas tidak relevan -> dilewati
    ],
    transportation_name: [line([[lng - 0.004, lat - 0.004], [lng + 0.004, lat - 0.004]], { name: 'Jalan Poros Barong', class: 'tertiary' }),
      line([[lng - 0.004, lat - 0.006], [lng + 0.004, lat - 0.006]], { name: 'Jalan Gang Mawar', class: 'minor' }),
      line([[lng - 0.004, lat - 0.008], [lng + 0.004, lat - 0.008]], { name: 'Jalur Kereta', class: 'rail' })],
    waterway: [line([[lng - 0.003, lat + 0.006], [lng + 0.003, lat + 0.006]], { name: 'Sungai Nyuatan', class: 'river' })],
    water_name: [pt(lng + 0.006, lat - 0.002, { name: 'Danau Jempang', class: 'lake' })],
  }
}

export function encodeTile(layers, z, x, y) {
  const tiles = {}
  for (const [name, features] of Object.entries(layers)) {
    const index = new GeoJSONVT({ type: 'FeatureCollection', features }, { maxZoom: 14, indexMaxZoom: 14, buffer: 0, tolerance: 0 })
    const tile = index.getTile(z, x, y)
    if (tile && tile.features.length) tiles[name] = tile
  }
  if (!Object.keys(tiles).length) return null
  const bytes = vtpbf.fromGeojsonVt(tiles, { version: 2 })
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength)
}

/** fetch palsu: TileJSON + tile dari data contoh; URL lain -> `other(url, init)` atau gagal. */
export function createTileFetch({ lat, lng, tileJson = 'https://tiles.openfreemap.org/planet', other } = {}) {
  const calls = { tileJson: 0, tiles: [] }
  const layers = sampleLayers(lat, lng)
  const impl = async (url, init) => {
    const u = String(url)
    if (u === tileJson) { calls.tileJson += 1; return { ok: true, status: 200, json: async () => ({ tiles: ['https://tiles.test/planet/{z}/{x}/{y}.pbf'], maxzoom: 14 }) } }
    const m = /tiles\.test\/planet\/(\d+)\/(\d+)\/(\d+)\.pbf/.exec(u)
    if (m) {
      const [z, x, y] = m.slice(1).map(Number)
      calls.tiles.push(`${z}/${x}/${y}`)
      const buffer = encodeTile(layers, z, x, y)
      if (!buffer) return { ok: false, status: 404 }
      return { ok: true, status: 200, arrayBuffer: async () => buffer }
    }
    if (other) return other(u, init)
    throw new TypeError('Failed to fetch')
  }
  return { impl, calls }
}
