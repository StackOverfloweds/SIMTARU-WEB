// Helper geometri murni untuk WebGIS publik. Tidak menyentuh data sumber:
// semua fungsi hanya membaca GeoJSON dan tidak pernah memodifikasi koordinat.

export function validFeature(feature) {
  return feature?.type === 'Feature' && feature.geometry?.type && Array.isArray(feature.geometry.coordinates)
}

/**
 * Bounding box [south, west, north, east] dari daftar Feature GeoJSON.
 * Dihitung langsung dari koordinat mentah (tanpa membuat objek per vertex),
 * sehingga peta bisa langsung fitBounds sebelum layer selesai digambar.
 */
export function featuresBounds(features) {
  let minLng = Infinity
  let minLat = Infinity
  let maxLng = -Infinity
  let maxLat = -Infinity

  const walk = (coords) => {
    if (typeof coords[0] === 'number') {
      const lng = coords[0]
      const lat = coords[1]
      if (Number.isFinite(lng) && Number.isFinite(lat)) {
        if (lng < minLng) minLng = lng
        if (lng > maxLng) maxLng = lng
        if (lat < minLat) minLat = lat
        if (lat > maxLat) maxLat = lat
      }
      return
    }
    for (let i = 0; i < coords.length; i += 1) {
      const child = coords[i]
      if (Array.isArray(child)) walk(child)
    }
  }

  for (const feature of features || []) {
    const coordinates = feature?.geometry?.coordinates
    if (Array.isArray(coordinates)) walk(coordinates)
  }
  return minLng <= maxLng && minLat <= maxLat ? [minLat, minLng, maxLat, maxLng] : null
}

const darkCache = new Map()

/** Versi lebih gelap dari warna hex yang sama (untuk outline polygon). Non-hex dikembalikan apa adanya. */
export function darkenColor(color, factor = 0.72) {
  if (typeof color !== 'string') return color
  const key = `${color}|${factor}`
  if (darkCache.has(key)) return darkCache.get(key)
  let output = color
  const match = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(color.trim())
  if (match) {
    let hex = match[1]
    if (hex.length === 3) hex = hex.split('').map(char => char + char).join('')
    const value = parseInt(hex, 16)
    const channels = [(value >> 16) & 255, (value >> 8) & 255, value & 255]
      .map(channel => Math.max(0, Math.min(255, Math.round(channel * factor))))
    output = `#${channels.map(channel => channel.toString(16).padStart(2, '0')).join('')}`
  }
  darkCache.set(key, output)
  return output
}
