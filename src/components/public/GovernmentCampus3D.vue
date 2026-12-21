<script setup>
import { onMounted, onBeforeUnmount, ref } from 'vue'
import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'

const host = ref(null)
const ready = ref(false)
const error = ref('')
let renderer, scene, camera, controls, frameId, resizeObserver

/* ------------------------------------------------------------------
   KOORDINAT
   Semua posisi ditulis dalam PIXEL foto udara (1024 x 1024), lalu
   dikonversi otomatis ke satuan dunia 3D. Atas foto = utara = -z.
------------------------------------------------------------------- */
const S = 0.11
const wx = px => (px - 512) * S
const wz = py => (py - 512) * S
const rad = d => d * Math.PI / 180

/* ---------- material & helper dasar ---------- */
const matCache = new Map()
const mat = (color, roughness = 0.9) => {
  const key = color + '|' + roughness
  if (!matCache.has(key)) matCache.set(key, new THREE.MeshStandardMaterial({ color, roughness }))
  return matCache.get(key)
}

function canvasTex(draw, size, repX, repY) {
  const c = document.createElement('canvas')
  c.width = c.height = size
  draw(c.getContext('2d'), size)
  const t = new THREE.CanvasTexture(c)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.repeat.set(repX, repY)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 4
  return t
}
const texMat = (map) => new THREE.MeshStandardMaterial({ map, roughness: 0.95 })

function rectCanvasTex(draw, w, h) {
  const c = document.createElement('canvas')
  c.width = w; c.height = h
  draw(c.getContext('2d'), w, h)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 4
  return t
}

/* ---------- fasad bertekstur: jendela berbingkai + pintu, murah secara performa
   karena setiap bangunan tetap satu BoxGeometry (material per-wajah), bukan
   banyak objek jendela individual. ---------- */
const facadeMatCache = new Map()
function facadeMaterial(wallColor, aspect, floors, hasDoor) {
  const key = `${wallColor}|${aspect.toFixed(2)}|${floors}|${hasDoor}`
  if (facadeMatCache.has(key)) return facadeMatCache.get(key)
  const texW = 256
  const texH = Math.max(48, Math.round(texW / aspect))
  const map = rectCanvasTex((g, w, h) => {
    g.fillStyle = wallColor
    g.fillRect(0, 0, w, h)
    // garis pembagi lantai
    const rowH = h / floors
    g.strokeStyle = 'rgba(0,0,0,.08)'
    g.lineWidth = Math.max(1, h * 0.01)
    for (let f = 1; f < floors; f++) {
      g.beginPath(); g.moveTo(0, f * rowH); g.lineTo(w, f * rowH); g.stroke()
    }
    // grid jendela per lantai
    const cols = Math.max(2, Math.round(w / (h / floors) * 0.9))
    const marginX = w * 0.045, marginTop = rowH * 0.22, marginBottom = rowH * 0.22
    const cellW = (w - marginX * 2) / cols
    const winW = cellW * 0.62, winH = rowH - marginTop - marginBottom
    for (let f = 0; f < floors; f++) {
      const rowY = f * rowH
      for (let c = 0; c < cols; c++) {
        // lewati jendela tengah-bawah bila ada pintu
        if (hasDoor && f === floors - 1 && c === Math.floor(cols / 2)) continue
        const x = marginX + c * cellW + (cellW - winW) / 2
        const y = rowY + marginTop
        g.fillStyle = '#4b6a63'
        g.fillRect(x, y, winW, winH)
        g.fillStyle = 'rgba(255,255,255,.16)'
        g.fillRect(x, y, winW, winH * 0.42)
        g.strokeStyle = 'rgba(255,250,235,.85)'
        g.lineWidth = Math.max(1, winW * 0.07)
        g.strokeRect(x, y, winW, winH)
        g.beginPath(); g.moveTo(x + winW / 2, y); g.lineTo(x + winW / 2, y + winH); g.stroke()
      }
    }
    if (hasDoor) {
      const doorW = cellW * 0.9, doorH = rowH * 0.92
      const x = (w - doorW) / 2, y = h - doorH
      g.fillStyle = '#3c2a1e'
      g.fillRect(x, y, doorW, doorH)
      g.strokeStyle = 'rgba(255,250,235,.7)'
      g.lineWidth = Math.max(1, doorW * 0.05)
      g.strokeRect(x, y, doorW, doorH)
    }
  }, texW, texH)
  const m = texMat(map)
  facadeMatCache.set(key, m)
  return m
}

function flatRect(parent, px, py, wPx, dPx, material, y, rotDeg = 0) {
  const g = new THREE.PlaneGeometry(wPx * S, dPx * S)
  g.rotateX(-Math.PI / 2)
  const m = new THREE.Mesh(g, material)
  m.position.set(wx(px), y, wz(py))
  m.rotation.y = -rad(rotDeg)
  m.receiveShadow = true
  parent.add(m)
  return m
}

function flatDisc(parent, px, py, rPx, material, y, seg = 56) {
  const g = new THREE.CircleGeometry(rPx * S, seg)
  g.rotateX(-Math.PI / 2)
  const m = new THREE.Mesh(g, material)
  m.position.set(wx(px), y, wz(py))
  m.receiveShadow = true
  parent.add(m)
  return m
}

function flatRing(parent, px, py, r0, r1, material, y, thetaStart = 0, thetaLen = Math.PI * 2, seg = 48) {
  const g = new THREE.RingGeometry(r0 * S, r1 * S, seg, 1, thetaStart, thetaLen)
  g.rotateX(-Math.PI / 2)
  const m = new THREE.Mesh(g, material)
  m.position.set(wx(px), y, wz(py))
  m.receiveShadow = true
  parent.add(m)
  return m
}

function addBox(parent, x, y, z, sx, sy, sz, material, rotation = 0, cast = true) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), material)
  mesh.position.set(x, y, z)
  mesh.rotation.y = rotation
  mesh.castShadow = cast
  mesh.receiveShadow = true
  parent.add(mesh)
  return mesh
}

/* ---------- penghalang untuk penempatan pohon ---------- */
const solids = []   // [x, z, radius]   bangunan / bundaran
const rects = []    // [x0, z0, x1, z1] area perkerasan / lapangan
const roadLines = [] // { pts:[Vector2...], half }
const blockRectPx = (x0, y0, x1, y1) => rects.push([wx(x0), wz(y0), wx(x1), wz(y1)])
const blockDiscPx = (px, py, r) => solids.push([wx(px), wz(py), r * S])

function distSeg(px, pz, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az
  const l2 = dx * dx + dz * dz
  let t = l2 ? ((px - ax) * dx + (pz - az) * dz) / l2 : 0
  t = Math.max(0, Math.min(1, t))
  return Math.hypot(px - (ax + t * dx), pz - (az + t * dz))
}
function blocked(x, z) {
  for (const [sx, sz, r] of solids) if (Math.hypot(x - sx, z - sz) < r) return true
  for (const [x0, z0, x1, z1] of rects) if (x > x0 && x < x1 && z > z0 && z < z1) return true
  for (const road of roadLines) {
    const p = road.pts
    for (let i = 0; i < p.length - 1; i++) {
      if (distSeg(x, z, p[i].x, p[i].y, p[i + 1].x, p[i + 1].y) < road.half + 1.3) return true
    }
  }
  return false
}

/* ---------- jalan: pita mengikuti kurva halus ---------- */
function makeCurvePoints(pxPoints, closed, samples) {
  const curve = new THREE.CatmullRomCurve3(
    pxPoints.map(([x, y]) => new THREE.Vector3(wx(x), 0, wz(y))), closed, 'centripetal'
  )
  return curve.getPoints(samples).map(v => new THREE.Vector2(v.x, v.z))
}

function ribbon(parent, pts, width, material, y, closed = false) {
  // pts: Vector2[] (x, z)
  const n = pts.length
  const pos = [], norm = [], idx = []
  for (let i = 0; i < n; i++) {
    const prev = pts[closed ? (i - 1 + n) % n : Math.max(i - 1, 0)]
    const next = pts[closed ? (i + 1) % n : Math.min(i + 1, n - 1)]
    const tx = next.x - prev.x, tz = next.y - prev.y
    const len = Math.hypot(tx, tz) || 1
    const nx = -tz / len, nz = tx / len
    const p = pts[i]
    pos.push(p.x + nx * width / 2, y, p.y + nz * width / 2)
    pos.push(p.x - nx * width / 2, y, p.y - nz * width / 2)
    norm.push(0, 1, 0, 0, 1, 0)
  }
  const segs = closed ? n : n - 1
  for (let i = 0; i < segs; i++) {
    const a = 2 * i, b = a + 1
    const c = 2 * ((i + 1) % n), d = c + 1
    idx.push(a, c, b, b, c, d)
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('normal', new THREE.Float32BufferAttribute(norm, 3))
  g.setIndex(idx)
  const m = new THREE.Mesh(g, material)
  m.receiveShadow = true
  parent.add(m)
  return m
}

function pointNormals(pts, closed) {
  const n = pts.length
  const normals = []
  for (let i = 0; i < n; i++) {
    const prev = pts[closed ? (i - 1 + n) % n : Math.max(i - 1, 0)]
    const next = pts[closed ? (i + 1) % n : Math.min(i + 1, n - 1)]
    const tx = next.x - prev.x, tz = next.y - prev.y
    const len = Math.hypot(tx, tz) || 1
    normals.push(new THREE.Vector2(-tz / len, tx / len))
  }
  return normals
}
function offsetPts(pts, normals, offset) {
  return pts.map((p, i) => new THREE.Vector2(p.x + normals[i].x * offset, p.y + normals[i].y * offset))
}

/* garis marka putus-putus mengikuti kurva jalan — dipakai untuk centerline
   dan marka persimpangan; jauh lebih murah & realistis dari pita polos. */
function dashedLine(parent, pts, closed, y, color = '#e7e3d2', dashLen = 1.5, gapLen = 1.1, width = 0.14) {
  const n = pts.length
  const segs = closed ? n : n - 1
  const m = mat(color, 0.6)
  let dashOn = true, remaining = dashLen
  for (let i = 0; i < segs; i++) {
    const a = pts[i], b = pts[(i + 1) % n]
    const segLen = Math.hypot(b.x - a.x, b.y - a.y)
    if (!segLen) continue
    const ang = Math.atan2(b.y - a.y, b.x - a.x)
    let t0 = 0
    while (t0 < segLen) {
      const step = Math.min(remaining, segLen - t0)
      if (dashOn && step > 0.03) {
        const midT = (t0 + step / 2) / segLen
        const box = new THREE.Mesh(new THREE.BoxGeometry(step, 0.02, width), m)
        box.position.set(a.x + (b.x - a.x) * midT, y, a.y + (b.y - a.y) * midT)
        box.rotation.y = -ang
        parent.add(box)
      }
      t0 += step
      remaining -= step
      if (remaining <= 0.0001) { dashOn = !dashOn; remaining = dashOn ? dashLen : gapLen }
    }
  }
}

function addRoad(parent, pxPoints, { width = 2.4, closed = false, samples = 120, median = 0, y = 0.12, sidewalk = true } = {}) {
  const pts = makeCurvePoints(pxPoints, closed, samples)
  const hasWalk = sidewalk && width >= 1.8
  const curbW0 = 0.26, walkW0 = 1.1
  roadLines.push({ pts, half: width / 2 + (hasWalk ? curbW0 + walkW0 : 0) })
  ribbon(parent, pts, width, mat('#3a3f3f'), y, closed)
  // garis tepi jalan (edge line) putih pudar di kedua sisi
  const normals = pointNormals(pts, closed)
  ribbon(parent, offsetPts(pts, normals, width / 2 - 0.08), 0.1, mat('#d8d4c2'), y + 0.02, closed)
  ribbon(parent, offsetPts(pts, normals, -(width / 2 - 0.08)), 0.1, mat('#d8d4c2'), y + 0.02, closed)
  if (median) {
    ribbon(parent, pts, median, mat('#6f9158'), y + 0.03, closed)
  } else {
    dashedLine(parent, pts, closed, y + 0.025, '#e7e3d2')
  }
  // kerb + trotoar di kedua sisi, hanya untuk jalan yang cukup lebar
  if (sidewalk && width >= 1.8) {
    const curbW = 0.26, walkW = 1.1
    for (const sign of [1, -1]) {
      const curbCenter = offsetPts(pts, normals, sign * (width / 2 + curbW / 2))
      ribbon(parent, curbCenter, curbW, mat('#8d897c'), y + 0.016, closed)
      const walkCenter = offsetPts(pts, normals, sign * (width / 2 + curbW + walkW / 2))
      ribbon(parent, walkCenter, walkW, mat('#d9d4c3'), y + 0.02, closed)
    }
  }
}

/* ---------- bangunan ---------- */
// Disesuaikan dengan foto referensi kawasan: didominasi genteng terracotta
// hangat, aksen cokelat tua gelap pada paviliun/gedung utama, sedikit merah bata.
const ROOF = {
  orange: '#c17a4e', brown: '#a3663f', salmon: '#d9906a',
  dark: '#3f2e22', red: '#b4512f', gray: '#a8a8a0'
}

const podiumM = mat('#c7c2ae', 0.95)
const fasciaCache = new Map()
const fasciaMat = (roofColor) => {
  if (!fasciaCache.has(roofColor)) {
    const c = new THREE.Color(roofColor).multiplyScalar(0.62)
    fasciaCache.set(roofColor, new THREE.MeshStandardMaterial({ color: c, roughness: 0.8 }))
  }
  return fasciaCache.get(roofColor)
}

function addBuilding(parent, px, py, wPx, dPx, h, rot = 0, o = {}) {
  const w = wPx * S, d = dPx * S
  const g = new THREE.Group()
  g.position.set(wx(px), 0.1, wz(py))
  g.rotation.y = -rad(rot)
  const wallColor = o.wall || '#efe8d6'
  const wallM = mat(wallColor)
  const roofM = mat(o.roof || ROOF.orange, 0.75)
  const ridgeX = w >= d
  const floors = Math.max(1, Math.min(3, Math.round(h / 1.9)))

  // podium/plinth tipis di bawah bangunan, memberi kedalaman tanpa menambah draw call berarti
  if (o.podium !== false) {
    addBox(g, 0, 0.14, 0, w + 0.5, 0.28, d + 0.5, podiumM, 0, false)
  }

  // badan bangunan: fasad jendela via tekstur (murah) pada sisi memanjang, dinding polos di sisi lain
  const facadeLong = facadeMaterial(wallColor, (ridgeX ? w : d) / h, floors, !!o.entrance)
  const faceMats = [wallM, wallM, wallM, wallM, wallM, wallM]
  if (ridgeX) { faceMats[4] = facadeLong; faceMats[5] = facadeLong }
  else { faceMats[0] = facadeLong; faceMats[1] = facadeLong }
  const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), faceMats)
  body.position.y = h / 2
  body.castShadow = true
  body.receiveShadow = true
  g.add(body)

  // portico: kolom + atap teras di muka depan (hanya bangunan penting)
  if (o.portico > 0) {
    const n = o.portico
    const faceSpan = (ridgeX ? w : d) * 0.74
    const colH = h * 0.62
    const colR = Math.max(0.1, h * 0.045)
    const frontZ = (ridgeX ? d : w) / 2 + colR + 0.05
    for (let i = 0; i < n; i++) {
      const t = n === 1 ? 0.5 : i / (n - 1)
      const off = (t - 0.5) * faceSpan
      const col = new THREE.Mesh(new THREE.CylinderGeometry(colR, colR * 1.15, colH, 10), podiumM)
      col.castShadow = true
      if (ridgeX) col.position.set(off, colH / 2, frontZ)
      else col.position.set(frontZ, colH / 2, off)
      g.add(col)
    }
    const slabLong = faceSpan + colR * 3
    const slabShort = (ridgeX ? d : w) * 0.42
    addBox(
      g,
      ridgeX ? 0 : frontZ - 0.3,
      colH + 0.08,
      ridgeX ? frontZ - 0.3 : 0,
      ridgeX ? slabLong : slabShort,
      0.16,
      ridgeX ? slabShort : slabLong,
      podiumM, 0, true,
    )
  }

  // tangga + pintu masuk utama (hanya bangunan dengan o.entrance)
  if (o.entrance) {
    const stepW = (ridgeX ? w : d) * 0.26
    const frontZ = (ridgeX ? d : w) / 2
    for (let s = 0; s < 3; s++) {
      const sw = stepW + s * 0.6, sh = 0.1, sd = 0.45
      const pos = frontZ + 0.25 + s * sd * 0.9
      const box = new THREE.Mesh(new THREE.BoxGeometry(sw, sh, sd), podiumM)
      if (ridgeX) box.position.set(0, sh / 2, pos)
      else box.position.set(pos, sh / 2, 0)
      box.receiveShadow = true
      g.add(box)
    }
  }

  const span = ridgeX ? d : w
  const len = ridgeX ? w : d
  const rh = o.rh || Math.max(1, span * 0.34)

  if (o.flat) {
    // atap datar + parapet — untuk bangunan pendukung bergaya modern
    const slabH = 0.22
    addBox(g, 0, h + slabH / 2, 0, w + 0.3, slabH, d + 0.3, roofM, 0, true)
    const pw = 0.14
    addBox(g, 0, h + slabH + 0.18, d / 2 + 0.15 - pw / 2, w + 0.3, 0.36, pw, fasciaMat(o.roof || ROOF.orange), 0, false)
    addBox(g, 0, h + slabH + 0.18, -(d / 2 + 0.15 - pw / 2), w + 0.3, 0.36, pw, fasciaMat(o.roof || ROOF.orange), 0, false)
    addBox(g, w / 2 + 0.15 - pw / 2, h + slabH + 0.18, 0, pw, 0.36, d + 0.3, fasciaMat(o.roof || ROOF.orange), 0, false)
    addBox(g, -(w / 2 + 0.15 - pw / 2), h + slabH + 0.18, 0, pw, 0.36, d + 0.3, fasciaMat(o.roof || ROOF.orange), 0, false)
  } else if (o.hip) {
    const overhang = 1.16
    const cone = new THREE.ConeGeometry(1, rh, 4)
    cone.rotateY(Math.PI / 4)
    const roof = new THREE.Mesh(cone, roofM)
    roof.scale.set(w / 1.4142 * overhang, 1, d / 1.4142 * overhang)
    roof.position.y = h + rh / 2
    roof.castShadow = true
    g.add(roof)
    // fasia keliling dasar atap limas
    const fasciaR = Math.max(w, d) / 2 * overhang * 0.98
    flatRing(g, 0, 0, fasciaR - 0.12, fasciaR, fasciaMat(o.roof || ROOF.orange), h + 0.02, 0, Math.PI * 2, 4)
  } else {
    const overhangSpan = span * 0.62, overhangLen = len * 1.1
    const shape = new THREE.Shape()
    shape.moveTo(-overhangSpan, 0)
    shape.lineTo(overhangSpan, 0)
    shape.lineTo(0, rh)
    shape.closePath()
    const geo = new THREE.ExtrudeGeometry(shape, { depth: overhangLen, bevelEnabled: false })
    geo.translate(0, 0, -overhangLen * 0.5)
    if (ridgeX) geo.rotateY(Math.PI / 2)
    const roof = new THREE.Mesh(geo, roofM)
    roof.position.y = h
    roof.castShadow = true
    g.add(roof)
    // bubungan (ridge cap) tipis di puncak atap pelana
    const ridgeGeo = new THREE.BoxGeometry(ridgeX ? overhangLen : 0.18, 0.14, ridgeX ? 0.18 : overhangLen)
    const ridgeCap = new THREE.Mesh(ridgeGeo, fasciaMat(o.roof || ROOF.orange))
    ridgeCap.position.y = h + rh
    g.add(ridgeCap)
  }

  parent.add(g)
  solids.push([wx(px), wz(py), Math.max(w, d) / 2 + 0.4])
  return g
}

/* ---------- bundaran ---------- */
function addRoundabout(parent, px, py, rPx) {
  flatDisc(parent, px, py, rPx, mat('#3f484a'), 0.13)
  flatDisc(parent, px, py, rPx * 0.74, mat('#d6d2bf'), 0.17)
  flatDisc(parent, px, py, rPx * 0.68, mat('#6b9a4f'), 0.2)
  flatRing(parent, px, py, rPx * 0.36, rPx * 0.44, mat('#4f8445'), 0.23, 0, Math.PI * 2, 40)
  flatRing(parent, px, py, rPx * 0.12, rPx * 0.18, mat('#a5c27c'), 0.24, 0, Math.PI * 2, 32)
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4
    const shrub = new THREE.Mesh(new THREE.SphereGeometry(0.4, 8, 6), mat('#3f7546'))
    shrub.scale.set(1, 0.55, 1)
    shrub.position.set(wx(px) + Math.cos(a) * rPx * S * 0.52, 0.45, wz(py) + Math.sin(a) * rPx * S * 0.52)
    parent.add(shrub)
  }
  blockDiscPx(px, py, rPx + 6)
}

/* ---------- pohon (instanced) ---------- */
function mulberry32(a) {
  return function () {
    a |= 0; a = a + 0x6D2B79F5 | 0
    let t = Math.imul(a ^ a >>> 15, 1 | a)
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t
    return ((t ^ t >>> 14) >>> 0) / 4294967296
  }
}

function addForest(parent, zones) {
  const rand = mulberry32(20260)
  const lists = [[], [], []] // 0: kanopi lebar, 1: tinggi/ornamental kerucut, 2: semak/ornamental kecil
  for (const [x0, y0, x1, y1, count] of zones) {
    let placed = 0, tries = 0
    while (placed < count && tries < count * 8) {
      tries++
      const px = x0 + rand() * (x1 - x0)
      const py = y0 + rand() * (y1 - y0)
      const x = wx(px), z = wz(py)
      if (blocked(x, z)) continue
      const r = rand()
      const sp = r < 0.56 ? 0 : r < 0.84 ? 1 : 2
      const scaleBase = sp === 2 ? 0.42 + rand() * 0.26 : 0.8 + rand() * 0.45
      lists[sp].push([x, z, scaleBase, rand()])
      placed++
    }
  }
  const palette = ['#2b5a2e', '#3a7438', '#47843f', '#2f6335', '#58914a', '#3d6f31'].map(c => new THREE.Color(c))
  const dummy = new THREE.Object3D()
  const buildSpecies = (trunkGeo, crownGeo, list, trunkYMul, crownYMul, crownSX, crownSY) => {
    if (!list.length) return
    const trunks = new THREE.InstancedMesh(trunkGeo, mat('#66503a'), list.length)
    const crowns = new THREE.InstancedMesh(crownGeo, new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.92 }), list.length)
    list.forEach(([x, z, s, r], i) => {
      dummy.rotation.set(0, 0, 0)
      dummy.position.set(x, 0.1 + trunkYMul * s, z)
      dummy.scale.set(s, s, s)
      dummy.updateMatrix(); trunks.setMatrixAt(i, dummy.matrix)
      dummy.position.set(x, 0.1 + crownYMul * s, z)
      dummy.scale.set(crownSX * s, crownSY * s, crownSX * s)
      dummy.rotation.set(r * 0.3, r * 6, r * 0.2)
      dummy.updateMatrix(); crowns.setMatrixAt(i, dummy.matrix)
      crowns.setColorAt(i, palette[Math.floor(r * 997) % palette.length])
   })
    trunks.castShadow = true
    crowns.castShadow = true
    crowns.receiveShadow = true
    parent.add(trunks, crowns)
  }
  // spesies 0: pohon berkanopi lebar (eksisting)
  buildSpecies(new THREE.CylinderGeometry(0.14, 0.2, 1.6, 6), new THREE.IcosahedronGeometry(1, 1), lists[0], 0.8, 2.0, 1.7, 1.5)
  // spesies 1: pohon tinggi, kanopi meruncing
  buildSpecies(new THREE.CylinderGeometry(0.11, 0.17, 2.2, 6), new THREE.ConeGeometry(1, 2.1, 7), lists[1], 1.1, 2.75, 1.1, 1.3)
  // spesies 2: pohon/semak ornamental kecil, kanopi bulat rapat
  buildSpecies(new THREE.CylinderGeometry(0.09, 0.13, 1.0, 6), new THREE.SphereGeometry(1, 8, 6), lists[2], 0.5, 1.25, 1.2, 1.0)
}

/* ---------- pagar tanaman / hedge: baris semak rapat di sepanjang kurva ---------- */
function circleWorldPts(px, py, rPx, samples = 48) {
  const cx = wx(px), cz = wz(py), r = rPx * S
  const pts = []
  for (let i = 0; i < samples; i++) {
    const a = i / samples * Math.PI * 2
    pts.push(new THREE.Vector2(cx + Math.cos(a) * r, cz + Math.sin(a) * r))
  }
  return pts
}
function addHedge(parent, pts, closed, offset, height = 0.55, color = '#3f7546') {
  const normals = pointNormals(pts, closed)
  const line = offsetPts(pts, normals, offset)
  const n = line.length
  const count = closed ? n : n - 1
  if (count <= 0) return
  const geo = new THREE.BoxGeometry(0.55, height, 0.55)
  const mesh = new THREE.InstancedMesh(geo, mat(color), count)
  const dummy = new THREE.Object3D()
  for (let i = 0; i < count; i++) {
    const a = line[i], b = line[(i + 1) % n]
    const segLen = Math.hypot(b.x - a.x, b.y - a.y) || 0.55
    const ang = Math.atan2(b.y - a.y, b.x - a.x)
    dummy.position.set((a.x + b.x) / 2, height / 2, (a.y + b.y) / 2)
    dummy.rotation.set(0, -ang, 0)
    dummy.scale.set(segLen / 0.55 + 0.3, 1, 1)
    dummy.updateMatrix()
    mesh.setMatrixAt(i, dummy.matrix)
  }
  mesh.castShadow = true
  mesh.receiveShadow = true
  parent.add(mesh)
}

/* ---------- plaza lingkaran (taman formal) ---------- */
function addPlaza(parent) {
  const cx = 500, cy = 428
  const paving = mat('#dcd8c6')
  flatDisc(parent, cx, cy, 114, paving, 0.1, 96)
  flatRing(parent, cx, cy, 108, 113, mat('#f0ead8'), 0.13, 0, Math.PI * 2, 96)

  const lawn = mat('#6aa84a')
  const lawn2 = mat('#7fb45a')
  // dua lingkar petak rumput bergaris (12 sektor per lingkar)
  for (let i = 0; i < 12; i++) {
    const a0 = i * Math.PI / 6
    flatRing(parent, cx, cy, 66, 102, lawn, 0.15, a0 + 0.07, Math.PI / 6 - 0.14, 12)
    flatRing(parent, cx, cy, 36, 62, lawn2, 0.16, a0 + Math.PI / 12 + 0.08, Math.PI / 6 - 0.16, 12)
  }
  flatRing(parent, cx, cy, 63, 65, mat('#efe9d6'), 0.17, 0, Math.PI * 2, 64)
  // pelataran tengah + tugu
  flatDisc(parent, cx, cy, 33, mat('#e9e4d2'), 0.18, 64)
  flatRing(parent, cx, cy, 24, 28, mat('#8d8b80'), 0.2, 0, Math.PI * 2, 48)
  const base = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.8, 0.5, 32), mat('#cfcab8'))
  base.position.set(wx(cx), 0.4, wz(cy)); base.castShadow = true; parent.add(base)
  const tugu = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.45, 2.2, 12), mat('#b9a56a'))
  tugu.position.set(wx(cx), 1.6, wz(cy)); tugu.castShadow = true; parent.add(tugu)

  // kolam kecil di tepi atas plaza
  const water = mat('#4fa6a4', 0.3)
  for (const [px, py, w, d, r] of [[455, 357, 20, 10, 30], [538, 357, 20, 10, -30], [412, 403, 28, 10, 40], [590, 398, 28, 10, -35]]) {
    flatRect(parent, px, py, w, d, water, 0.19, r)
  }

  // setengah lingkaran kolam air mancur di selatan plaza
  const g = new THREE.CylinderGeometry(3.4, 3.4, 0.3, 40, 1, false, -Math.PI / 2, Math.PI)
  const pool = new THREE.Mesh(g, mat('#d8d3c0'))
  pool.position.set(wx(505), 0.25, wz(522)); pool.receiveShadow = true; parent.add(pool)
  const g2 = new THREE.CylinderGeometry(2.7, 2.7, 0.3, 40, 1, false, -Math.PI / 2, Math.PI)
  const pool2 = new THREE.Mesh(g2, water)
  pool2.position.set(wx(505), 0.32, wz(522)); parent.add(pool2)

  // pagar tanaman melingkar membingkai plaza
  addHedge(parent, circleWorldPts(cx, cy, 117, 72), true, 0, 0.5, '#3f7546')

  blockDiscPx(cx, cy, 124)
}

/* ---------- scene ---------- */
function makeScene() {
  scene = new THREE.Scene()
  scene.background = new THREE.Color('#8fa88a')
  scene.fog = new THREE.Fog('#8fa88a', 260, 480)
  camera = new THREE.PerspectiveCamera(38, 1, 1, 700)
  camera.position.set(0, 150, 105)

  renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.6))
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFSoftShadowMap
  renderer.outputColorSpace = THREE.SRGBColorSpace
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.12
  renderer.domElement.className = 'government-campus__canvas'
  host.value.appendChild(renderer.domElement)

  scene.add(new THREE.HemisphereLight('#f5f7e9', '#647b5d', 2.2))
  const sun = new THREE.DirectionalLight('#ffeec9', 3.0)
  sun.position.set(-70, 110, 60)
  sun.castShadow = true
  sun.shadow.mapSize.set(2048, 2048)
  sun.shadow.camera.left = -72; sun.shadow.camera.right = 72
  sun.shadow.camera.top = 72; sun.shadow.camera.bottom = -72
  sun.shadow.camera.far = 320
  sun.shadow.bias = -0.0003
  scene.add(sun)
  // lampu pengisi lembut dari arah berlawanan agar bayangan tidak terlalu gelap,
  // tanpa shadow map tambahan (murah secara performa)
  const fill = new THREE.DirectionalLight('#cfe3ff', 0.55)
  fill.position.set(60, 70, -50)
  scene.add(fill)

  const campus = new THREE.Group()
  scene.add(campus)

  /* --- tanah dan hamparan rumput --- */
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(320, 320), mat('#78945a'))
  ground.rotation.x = -Math.PI / 2
  ground.position.y = -0.05
  ground.receiveShadow = true
  campus.add(ground)

  const lawnTop = mat('#8fb272')
  flatRect(campus, 490, 125, 340, 135, lawnTop, 0.04)             // lapangan atas
  flatRect(campus, 885, 497, 125, 52, mat('#8fb069'), 0.04)       // lapangan kanan
  flatRect(campus, 888, 553, 125, 45, mat('#86a860'), 0.04)
  flatRect(campus, 835, 815, 150, 125, mat('#8aa45a'), 0.04)      // padang kanan bawah
  flatRect(campus, 522, 838, 410, 135, mat('#69a844'), 0.05)      // halaman depan
  addHedge(campus, [new THREE.Vector2(wx(305), wz(936)), new THREE.Vector2(wx(755), wz(936))], false, 0, 0.6, '#3f7546') // pagar tanaman median bawah
  blockRectPx(320, 60, 545, 195)
  blockRectPx(318, 770, 728, 905)

  // pola kotak jalur di halaman depan
  const pathM = mat('#d9dcc8')
  for (const gx of [415, 449, 483, 517, 551, 585, 620]) flatRect(campus, gx, 856, 2, 64, pathM, 0.07)
  for (const gy in { 825: 1, 856: 1, 888: 1 }) flatRect(campus, 517, Number(gy), 205, 2, pathM, 0.07)
  flatRect(campus, 515, 903, 74, 16, mat('#d3cfbd'), 0.09)        // tangga/plaza depan

  /* --- plaza batu besar di kiri --- */
  const tileTex = canvasTex((g, s) => {
    g.fillStyle = '#d6d2c3'; g.fillRect(0, 0, s, s)
    g.strokeStyle = '#bcb8a8'; g.lineWidth = 3
    g.strokeRect(1.5, 1.5, s - 3, s - 3)
    g.strokeStyle = '#c9c5b5'; g.lineWidth = 1.5
    g.beginPath(); g.moveTo(s / 2, 0); g.lineTo(s / 2, s); g.moveTo(0, s / 2); g.lineTo(s, s / 2); g.stroke()
  }, 128, 237 / 28, 420 / 28)
  flatRect(campus, 193, 690, 237, 420, texMat(tileTex), 0.08)
  blockRectPx(72, 478, 314, 902)

  /* --- perkerasan sekitar gedung utama --- */
  flatRect(campus, 515, 668, 262, 150, mat('#dbd6c5'), 0.08)
  flatRect(campus, 507, 560, 70, 60, mat('#dbd6c5'), 0.08)
  blockRectPx(388, 545, 645, 748)

  /* --- area parkir --- */
  const parkTex = canvasTex((g, s) => {
    g.fillStyle = '#555a5b'; g.fillRect(0, 0, s, s)
    g.strokeStyle = '#e8e6da'; g.lineWidth = 4
    for (let i = 0; i <= 6; i++) {
      const x = i * s / 6
      g.beginPath(); g.moveTo(x, 0); g.lineTo(x, s * 0.34); g.moveTo(x, s * 0.66); g.lineTo(x, s); g.stroke()
    }
  }, 128, 1, 1)
  const parkMat = texMat(parkTex)
  const parkTex2 = parkTex.clone(); parkTex2.needsUpdate = true; parkTex2.repeat.set(1, 3)
  flatRect(campus, 780, 650, 72, 132, texMat(parkTex2), 0.09)
  blockRectPx(742, 583, 818, 717)
  flatRect(campus, 183, 345, 46, 150, texMat(parkTex2.clone()), 0.09)
  blockRectPx(158, 262, 208, 425)
  flatRect(campus, 885, 652, 126, 134, mat('#d8d6cc'), 0.08)     // lahan kerasan kanan
  blockRectPx(822, 585, 950, 722)
  flatRect(campus, 355, 238, 60, 22, parkMat, 0.09)
  flatRect(campus, 640, 238, 55, 22, parkMat, 0.09)

  /* --- jalan --- */
  // jalan lingkar luar (membulat besar di sudut atas)
  addRoad(campus, [
    [300, 42], [500, 38], [700, 42], [820, 78], [905, 165], [953, 300], [968, 450],
    [968, 650], [952, 800], [905, 895], [873, 934], [760, 946], [500, 950],
    [290, 947], [180, 940], [112, 900], [68, 790], [44, 600], [44, 450],
    [60, 310], [105, 200], [185, 105]
  ], { width: 3.0, closed: true, samples: 360, median: 0.5 })

  // jalan lonjong dalam yang mengelilingi plaza & gedung utama
  const inner = []
  for (let t = -55; t <= 235; t += 8) {
    inner.push([517 + 187 * Math.cos(rad(t)), 560 + 235 * Math.sin(rad(t))])
  }
  addRoad(campus, inner, { width: 2.6, samples: 160, median: 0.4 })

  // jalan penghubung ke lingkar luar
  addRoad(campus, [[686, 38], [690, 200], [678, 330], [624, 367]], { width: 2.2 })
  addRoad(campus, [[318, 50], [320, 200], [340, 300], [410, 367]], { width: 2.2 })
  addRoad(campus, [[374, 711], [330, 780], [308, 850], [300, 918]], { width: 2.4 })
  addRoad(campus, [[660, 711], [715, 790], [745, 860], [755, 918]], { width: 2.4 })
  addRoad(campus, [[300, 918], [400, 921], [520, 921], [640, 921], [755, 918]], { width: 2.6, median: 0.35 })

  /* --- bundaran sudut bawah & air mancur depan --- */
  addRoundabout(campus, 130, 952, 44)
  addRoundabout(campus, 873, 932, 47)
  flatDisc(campus, 513, 766, 58, mat('#cfcab8'), 0.12, 64)
  flatDisc(campus, 513, 766, 38, mat('#e4dfcd'), 0.15, 48)
  flatDisc(campus, 513, 766, 27, mat('#d8d2bd'), 0.17, 48)
  flatDisc(campus, 513, 766, 21, mat('#4fa6a4', 0.3), 0.2, 48)
  const spout = new THREE.Mesh(new THREE.ConeGeometry(0.35, 1.6, 10), mat('#cbb56c'))
  spout.position.set(wx(513), 1.0, wz(766)); campus.add(spout)
  blockDiscPx(513, 766, 66)

  /* --- kolam teal di sekitar gedung utama --- */
  const water = mat('#4fa6a4', 0.3)
  flatRect(campus, 508, 577, 82, 30, water, 0.14)
  flatRect(campus, 551, 592, 16, 40, water, 0.14)
  flatRect(campus, 383, 722, 20, 20, water, 0.14)
  flatRect(campus, 642, 726, 28, 14, water, 0.14)

  /* --- plaza lingkaran --- */
  addPlaza(campus)

  /* --- gedung utama berbentuk V dengan paviliun bertingkat --- */
  addBuilding(campus, 457, 686, 122, 40, 4.6, 36, { roof: '#a9683d' })
  addBuilding(campus, 565, 683, 122, 40, 4.6, -42, { roof: '#a9683d' })
  addBuilding(campus, 510, 724, 30, 30, 4, 0, { roof: '#3f2e22', hip: true, rh: 2.4, entrance: true, portico: 4 })
  addBuilding(campus, 507, 640, 36, 28, 3.8, 0, { roof: '#a3663f' })
  addBuilding(campus, 507, 617, 62, 56, 4.6, 0, { roof: '#3a2a1f', hip: true, rh: 4.2, wall: '#e5dcc7', entrance: true, portico: 6 })

  /* --- bangunan sekitar --- */
  const B = (...a) => addBuilding(campus, ...a)
  const R = ROOF
  // bagian atas
  B(350, 155, 54, 32, 3.4, 0, { roof: R.salmon })
  B(477, 150, 32, 50, 3.6, 0, { roof: '#a3663f' })
  B(233, 208, 62, 38, 3.6, -28, { roof: R.brown })
  B(395, 272, 62, 38, 3.6, 28, { roof: R.orange })
  B(492, 255, 92, 40, 4.2, 0, { roof: R.brown })
  B(571, 262, 34, 50, 3.6, -20, { roof: R.orange })
  B(604, 272, 34, 50, 3.6, -20, { roof: R.orange })
  // kompleks U di atas tengah
  B(598, 104, 48, 22, 3.6, 0, { roof: R.salmon })
  B(558, 136, 26, 66, 3.6, 0, { roof: R.orange })
  B(634, 132, 26, 62, 3.6, 0, { roof: R.orange })
  B(655, 95, 16, 22, 3, 0, { roof: R.orange })
  // kanan atas
  B(748, 130, 34, 52, 3.6, 0, { roof: R.brown })
  B(785, 226, 30, 54, 3.6, -32, { roof: R.orange })
  B(830, 281, 30, 56, 3.6, -32, { roof: R.orange })
  B(866, 343, 28, 54, 3.6, -25, { roof: R.orange })
  B(685, 309, 52, 30, 3.4, -28, { roof: R.brown })
  B(703, 339, 52, 30, 3.4, -28, { roof: R.brown })
  B(766, 336, 28, 46, 3.4, -25, { roof: R.orange })
  B(722, 373, 56, 28, 3.4, -5, { roof: R.brown })
  B(728, 406, 62, 26, 3.4, 0, { roof: R.brown })
  B(788, 490, 34, 76, 3.8, 0, { roof: '#8a5a3c' })
  B(745, 506, 14, 26, 3, 0, { roof: R.red })
  B(792, 538, 30, 34, 3.6, 0, { roof: '#8a5a3c' })
  // sayap kanan gedung utama
  B(630, 551, 92, 46, 4.4, 0, { roof: R.orange })
  B(646, 606, 34, 80, 4.2, 0, { roof: R.orange })
  // kiri gedung utama
  B(362, 590, 36, 86, 3.8, 0, { roof: R.orange })
  // kiri atas (dekat parkir)
  B(162, 283, 36, 54, 3.6, 30, { roof: R.orange })
  B(134, 347, 34, 52, 3.6, 15, { roof: R.orange })
  B(121, 414, 32, 56, 3.6, 0, { roof: R.orange })
  B(227, 354, 34, 50, 3.6, 15, { roof: R.orange })
  B(303, 319, 56, 28, 3.4, 28, { roof: R.brown })
  B(288, 351, 62, 34, 3.4, 18, { roof: R.brown })
  B(272, 388, 60, 30, 3.4, 0, { roof: R.orange })
  B(270, 422, 62, 34, 3.4, 0, { roof: R.brown })
  B(189, 347, 12, 50, 2.6, 0, { roof: R.red })
  B(200, 140, 40, 25, 3, 35, { roof: R.salmon })
  B(20, 200, 44, 18, 2.6, 0, { roof: '#d9d6cc', wall: '#f4f1e8', flat: true })
  // paviliun atap limas di plaza batu kiri
  B(129, 505, 38, 40, 3.4, 0, { roof: R.dark, hip: true, rh: 2.2 })
  B(155, 549, 42, 40, 3.6, 0, { roof: R.dark, hip: true, rh: 2.4 })
  B(228, 546, 70, 40, 3.6, 0, { roof: R.dark })
  B(183, 612, 86, 50, 4, 0, { roof: R.dark, hip: true, rh: 3 })
  // kanan bawah
  B(851, 650, 40, 38, 3.2, 0, { roof: '#b4512f' })
  B(892, 650, 44, 120, 3.8, 0, { roof: '#a84a2c' })
  B(822, 718, 20, 20, 2.4, 0, { roof: R.red })
  // pojok kanan atas
  B(937, 93, 42, 30, 3.2, 25, { roof: R.salmon })
  B(968, 143, 24, 42, 3, -20, { roof: R.orange })
  B(1000, 268, 30, 24, 2.8, 0, { roof: R.salmon })
  B(712, 96, 16, 20, 2.6, 0, { roof: R.gray, flat: true })

  /* --- hutan & barisan pohon --- */
  addForest(campus, [
    [0, 0, 160, 210, 120],        // hutan kiri atas
    [150, 0, 330, 38, 40],
    [330, 0, 780, 32, 50],
    [780, 0, 1024, 120, 120],     // hutan kanan atas
    [975, 120, 1024, 420, 50],
    [975, 420, 1024, 900, 40],
    [0, 230, 70, 470, 45],
    [0, 470, 70, 900, 40],
    [70, 230, 130, 480, 22],
    [270, 270, 400, 640, 140],    // rimbun di kiri plaza
    [390, 288, 630, 345, 50],     // di atas plaza
    [590, 290, 700, 500, 90],     // kanan plaza
    [420, 500, 470, 600, 20],
    [280, 620, 345, 780, 34],
    [685, 600, 790, 900, 95],
    [270, 780, 330, 915, 26],
    [300, 40, 330, 260, 22],
    [320, 40, 680, 60, 26],
    [455, 160, 540, 200, 20],
    [640, 60, 700, 300, 40],
    [700, 180, 800, 470, 40],
    [820, 100, 960, 200, 36],
    [930, 200, 975, 470, 30],
    [820, 590, 960, 780, 12],
    [780, 780, 960, 900, 28],
    [700, 900, 780, 940, 12],
    [170, 900, 300, 940, 20],
    [190, 960, 420, 1024, 44],
    [640, 950, 820, 1024, 32],
    [930, 900, 1024, 1024, 26]
  ])

  /* --- kontrol kamera --- */
  controls = new OrbitControls(camera, renderer.domElement)
  controls.enableDamping = true
  controls.dampingFactor = 0.08
  controls.rotateSpeed = 0.6
  controls.zoomSpeed = 0.75
  controls.minDistance = 16
  controls.maxDistance = 240
  controls.maxPolarAngle = Math.PI * 0.49
  controls.target.set(0, 0, 0)
  controls.update()

  resizeObserver = new ResizeObserver(resize)
  resizeObserver.observe(host.value)
  resize()
  ready.value = true
}

function resize() {
  if (!host.value || !renderer || !camera) return
  const width = Math.max(1, host.value.clientWidth)
  const height = Math.max(1, host.value.clientHeight)
  camera.aspect = width / height
  camera.updateProjectionMatrix()
  renderer.setSize(width, height, false)
}
function animate() {
  frameId = requestAnimationFrame(animate)
  controls?.update()
  renderer?.render(scene, camera)
}
/* ---------- preset kamera dengan transisi halus ---------- */
const CAMERA_PRESETS = {
  overview: { pos: [0, 150, 105], target: [0, 0, 0] },
  building: { pos: [wx(610), 42, wz(760)], target: [wx(512), 5, wz(650)] },
  ground: { pos: [wx(513), 8.5, wz(760)], target: [wx(513), 4, wz(680)] },
}
let tweenId = null
function easeInOutQuad(t) { return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2 }
function flyTo(presetName) {
  if (!camera || !controls) return
  const p = CAMERA_PRESETS[presetName]
  if (!p) return
  const fromPos = camera.position.clone()
  const fromTarget = controls.target.clone()
  const toPos = new THREE.Vector3(...p.pos)
  const toTarget = new THREE.Vector3(...p.target)
  const start = performance.now()
  const duration = 850
  if (tweenId) cancelAnimationFrame(tweenId)
  const step = () => {
    const t = Math.min(1, (performance.now() - start) / duration)
    const e = easeInOutQuad(t)
    camera.position.lerpVectors(fromPos, toPos, e)
    controls.target.lerpVectors(fromTarget, toTarget, e)
    controls.update()
    tweenId = t < 1 ? requestAnimationFrame(step) : null
  }
  tweenId = requestAnimationFrame(step)
}
function resetView() { flyTo('overview') }
function viewBuilding() { flyTo('building') }
function viewGround() { flyTo('ground') }
function zoomIn() { if (controls) { camera.position.lerp(controls.target, 0.18); controls.update() } }
function zoomOut() {
  if (!controls) return
  const dir = camera.position.clone().sub(controls.target)
  camera.position.copy(controls.target).add(dir.multiplyScalar(1.13))
  controls.update()
}

onMounted(() => {
  try {
    makeScene()
    animate()
    // Kontainer (grid 2 kolom di landing page) kadang belum final-width saat
    // frame pertama ini jalan, jadi canvas ter-render lebih sempit dari
    // kotaknya (sisa area menampilkan background placeholder, bukan 3D).
    // Paksa resize lagi setelah layout benar-benar settle.
    requestAnimationFrame(resize)
    window.addEventListener('load', resize)
  }
  catch (e) { console.error('3D campus initialization failed:', e); error.value = 'Visualisasi 3D tidak dapat dimuat pada perangkat ini.' }
})
onBeforeUnmount(() => {
  if (frameId) cancelAnimationFrame(frameId)
  if (tweenId) cancelAnimationFrame(tweenId)
  window.removeEventListener('load', resize)
  resizeObserver?.disconnect()
  controls?.dispose()
  if (scene) scene.traverse(obj => {
    obj.geometry?.dispose()
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material]
    mats.forEach(m => { if (m) { m.map?.dispose(); m.dispose() } })
 })
  matCache.clear()
  facadeMatCache.clear()
  fasciaCache.clear()
  solids.length = 0
  rects.length = 0
  roadLines.length = 0
  renderer?.dispose()
  renderer?.domElement?.remove()
})
</script>

<template>
  <div class="government-campus">
    <div ref="host" class="government-campus__viewport" aria-label="Model 3D kawasan pusat pemerintahan Kabupaten Kutai Barat"></div>
    <div v-if="!ready && !error" class="government-campus__loading"><span class="government-campus__spinner"></span><strong>Menyiapkan kawasan 3D...</strong></div>
    <div v-if="error" class="government-campus__error">{{ error }}</div>
    <div class="government-campus__controls" aria-label="Kontrol model 3D">
      <button type="button" aria-label="Perbesar" title="Perbesar" @click="zoomIn">+</button>
      <button type="button" aria-label="Perkecil" title="Perkecil" @click="zoomOut">−</button>
      <button type="button" aria-label="Reset sudut pandang" title="Reset tampilan" @click="resetView">↺</button>
    </div>
    <div class="government-campus__presets" aria-label="Preset sudut pandang">
      <button type="button" title="Tampilan keseluruhan kawasan" @click="resetView">Overview</button>
      <button type="button" title="Perbesar ke gedung utama" @click="viewBuilding">Building View</button>
      <button type="button" title="Sudut pandang setara tanah" @click="viewGround">Ground</button>
    </div>
    <div class="government-campus__hint"><span class="government-campus__live"></span> DRAG UNTUK MEMUTAR · SCROLL UNTUK ZOOM</div>
    <div class="government-campus__label"><strong>PUSAT PEMERINTAHAN</strong><small>KABUPATEN KUTAI BARAT</small></div>
  </div>
</template>

<style scoped>
.government-campus{position:relative;min-height:440px;height:100%;overflow:hidden;border:1px solid rgba(255,255,255,.16);background:linear-gradient(145deg,#b8c9c1,#6e8879);box-shadow:0 24px 55px rgba(0,0,0,.2);isolation:isolate}
.government-campus__viewport{position:absolute;inset:0;touch-action:pan-y}
.government-campus__canvas{display:block;width:100%;height:100%;outline:none}
.government-campus__controls{position:absolute;right:16px;top:16px;display:grid;gap:6px}
.government-campus__controls button{width:36px;height:36px;border:1px solid rgba(255,255,255,.55);border-radius:10px;background:rgba(13,35,53,.76);color:#fff;font-size:21px;line-height:1;cursor:pointer;backdrop-filter:blur(8px)}
.government-campus__presets{position:absolute;left:16px;top:16px;display:flex;gap:6px;flex-wrap:wrap;max-width:min(78%,360px)}
.government-campus__presets button{padding:7px 12px;border:1px solid rgba(255,255,255,.4);border-radius:999px;background:rgba(13,35,53,.68);color:#fff;font-size:10px;font-weight:700;letter-spacing:.03em;cursor:pointer;backdrop-filter:blur(8px);white-space:nowrap}
.government-campus__presets button:hover{background:var(--color-accent);color:var(--color-primary);border-color:transparent}
@media(max-width:620px){.government-campus__presets{display:none}}
.government-campus__controls button:hover{background:var(--color-accent);color:var(--color-primary)}
.government-campus__hint{position:absolute;right:15px;bottom:15px;display:flex;align-items:center;gap:7px;padding:9px 11px;border:1px solid rgba(255,255,255,.2);border-radius:999px;background:rgba(10,30,45,.72);color:#fff;font-size:8px;font-weight:800;letter-spacing:.1em;pointer-events:none}
.government-campus__live{width:7px;height:7px;border-radius:50%;background:#6fce9a;box-shadow:0 0 0 4px rgba(111,206,154,.14)}
.government-campus__label{position:absolute;left:16px;bottom:15px;display:grid;gap:3px;padding:10px 13px;border-left:3px solid var(--color-accent);background:rgba(10,30,45,.78);color:#fff;pointer-events:none}
.government-campus__label strong{font-size:9px;letter-spacing:.12em}.government-campus__label small{font-size:7px;letter-spacing:.13em;color:rgba(255,255,255,.65)}
.government-campus__loading,.government-campus__error{position:absolute;inset:0;display:grid;place-content:center;justify-items:center;gap:12px;background:#dce5df;color:var(--color-primary);font-size:12px}
.government-campus__spinner{width:28px;height:28px;border:3px solid rgba(23,54,107,.18);border-top-color:#b28b0b;border-radius:50%;animation:campus-spin .8s linear infinite}
@keyframes campus-spin{to{transform:rotate(360deg)}}
@media(max-width:800px){.government-campus{min-height:370px}}
@media(max-width:540px){.government-campus{min-height:310px}.government-campus__hint{font-size:7px;right:9px;bottom:9px}.government-campus__label{left:9px;bottom:9px}}
@media(prefers-reduced-motion:reduce){.government-campus__spinner{animation:none}}
</style>