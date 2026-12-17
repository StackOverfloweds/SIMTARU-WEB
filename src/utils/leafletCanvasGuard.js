import L from 'leaflet'

// Bug Leaflet yang dikenal: bila peta dihapus saat redraw canvas masih tertunda, frame animasi
// berikutnya memanggil _redraw pada renderer yang konteksnya sudah dihapus
// ("Cannot read properties of undefined (reading 'save' / 'clearRect')").
// Pengaman: redraw/update pada canvas yang sudah dilepas diabaikan. Idempoten dan hanya menambah keamanan.
export function guardLeafletCanvas() {
  const proto = L.Canvas?.prototype
  if (!proto || proto._simtaruGuarded) return
  for (const name of ['_redraw', '_update']) {
    const original = proto[name]
    if (typeof original !== 'function') continue
    proto[name] = function guarded(...args) {
      if (!this._ctx) { if (name === '_redraw') this._redrawRequest = null; return undefined }
      return original.apply(this, args)
    }
  }
  proto._simtaruGuarded = true
}

guardLeafletCanvas()
