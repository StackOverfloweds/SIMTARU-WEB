import test from 'node:test'
import assert from 'node:assert/strict'
import { validFeature, featuresBounds, darkenColor } from '../../src/utils/webgisGeometry.js'

test('validFeature hanya menerima Feature dengan koordinat array', () => {
  assert.ok(validFeature({ type: 'Feature', geometry: { type: 'Point', coordinates: [1, 2] } }))
  assert.ok(!validFeature({ type: 'Feature', geometry: null }))
  assert.ok(!validFeature({ type: 'Feature', geometry: { type: 'Point' } }))
  assert.ok(!validFeature({ type: 'FeatureCollection', features: [] }))
  assert.ok(!validFeature(null))
})

test('featuresBounds: Polygon, MultiPolygon, Point, koordinat 3D', () => {
  const features = [
    { geometry: { type: 'Polygon', coordinates: [[[115.0, -0.5], [115.2, -0.5], [115.2, -0.3], [115.0, -0.5]]] } },
    { geometry: { type: 'MultiPolygon', coordinates: [[[[116.0, 0.1], [116.1, 0.1], [116.1, 0.2], [116.0, 0.1]]]] } },
    { geometry: { type: 'Point', coordinates: [114.5, -1.0, 35] } },
  ]
  // [south, west, north, east]
  assert.deepEqual(featuresBounds(features), [-1.0, 114.5, 0.2, 116.1])
})

test('featuresBounds: input kosong atau tidak valid -> null, nilai NaN diabaikan', () => {
  assert.equal(featuresBounds([]), null)
  assert.equal(featuresBounds(null), null)
  assert.equal(featuresBounds([{ geometry: { coordinates: [[NaN, NaN]] } }]), null)
  assert.deepEqual(featuresBounds([{ geometry: { coordinates: [[1, 2], [NaN, 9], [3, 4]] } }]), [2, 1, 4, 3])
})

test('featuresBounds tidak memodifikasi data sumber', () => {
  const features = [{ type: 'Feature', geometry: { type: 'Polygon', coordinates: [[[1, 2], [3, 4], [5, 6], [1, 2]]] } }]
  const before = JSON.stringify(features)
  featuresBounds(features)
  assert.equal(JSON.stringify(features), before)
})

test('darkenColor: hex 6 digit, hex 3 digit, dan non-hex', () => {
  assert.equal(darkenColor('#ffffff'), '#b8b8b8')
  assert.equal(darkenColor('#f00'), '#b80000')
  assert.equal(darkenColor('#000000'), '#000000')
  assert.equal(darkenColor('red'), 'red')
  assert.equal(darkenColor('rgb(10,20,30)'), 'rgb(10,20,30)')
  assert.equal(darkenColor(undefined), undefined)
})
