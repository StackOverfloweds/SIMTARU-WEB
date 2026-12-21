// Util murni (tanpa state) untuk tools peta: ukur jarak/luas, pembacaan
// koordinat, dan penempatan titik kustom. Dipakai bersama oleh WebGIS publik
// (src/pages/WebGIS.vue) dan Peta & Layer admin
// (src/pages/admin/BackendFeatureManagement.vue) supaya logikanya tidak
// terduplikasi dan tetap konsisten di kedua tempat.

export function haversineDistance(a, b) {
  const radius = 6371008.8
  const rad = value => value * Math.PI / 180
  const dLat = rad(b.lat - a.lat)
  const dLng = rad(b.lng - a.lng)
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2
  return 2 * radius * Math.asin(Math.sqrt(h))
}

export function polygonArea(points) {
  const radius = 6378137
  const coordinates = points.map(point => [point.lng * Math.PI / 180, point.lat * Math.PI / 180])
  let total = 0
  for (let i = 0; i < coordinates.length; i += 1) {
    const current = coordinates[i]
    const next = coordinates[(i + 1) % coordinates.length]
    total += (next[0] - current[0]) * (2 + Math.sin(current[1]) + Math.sin(next[1]))
  }
  return Math.abs(total * radius * radius / 2)
}

export function formatDistance(meters) {
  return meters >= 1000 ? `${(meters / 1000).toFixed(3)} km` : `${meters.toFixed(2)} m`
}

export function formatArea(squareMeters) {
  return squareMeters >= 1000000 ? `${(squareMeters / 1000000).toFixed(4)} km²` : `${(squareMeters / 10000).toFixed(2)} ha`
}

export function formatLatLng(latlng, precision = 6) {
  return `${latlng.lat.toFixed(precision)}, ${latlng.lng.toFixed(precision)}`
}

export async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    return false
  }
}
