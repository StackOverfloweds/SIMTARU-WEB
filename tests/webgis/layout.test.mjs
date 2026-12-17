// Regresi tata letak: kontrol peta (pengatur basemap, legenda, status label) tidak boleh berada di bawah panel layer.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const vue = readFileSync(new URL('../../src/pages/WebGIS.vue', import.meta.url), 'utf8')
const css = readFileSync(new URL('../../src/assets/styles/webgis.css', import.meta.url), 'utf8')

const panelRule = /\.webgis-panel\{[^}]*\}/.exec(css)[0]
const panelLeft = Number(/left:(\d+)px/.exec(panelRule)[1])
const panelWidth = Number(/width:(\d+)px/.exec(panelRule)[1])
const leftOf = selector => Number(new RegExp(`${selector.replace('.', '\\.')}\\{[^}]*?left:(\\d+)px`).exec(vue)[1])

for (const selector of ['.simtaru-basemap-switch', '.simtaru-map-legend', '.simtaru-label-status']) {
  test(`${selector} berada di sebelah kanan panel layer pada desktop`, () => {
    assert.ok(leftOf(selector) >= panelLeft + panelWidth, `${selector} left=${leftOf(selector)} < tepi panel ${panelLeft + panelWidth}`)
  })
}
