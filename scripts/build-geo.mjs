// Proyecta los límites (es-atlas, IGN) una sola vez y guarda trazados SVG listos: el navegador no calcula geometría.
import { readFileSync, writeFileSync } from 'node:fs'
import { geoArea, geoConicConformal, geoPath } from 'd3-geo'
import { feature, merge } from 'topojson-client'
import { CCAA, PROVINCIAS, provinciasDe } from './territorios.mjs'

const topo = JSON.parse(readFileSync(new URL('../node_modules/es-atlas/es/provinces.json', import.meta.url)))
const geoms = Object.values(topo.objects)[0].geometries.filter((g) => PROVINCIAS[g.id])
const W = 1000, M = 24
const esCan = (id) => id === '35' || id === '38'
const col = (gs) => ({ type: 'FeatureCollection', features: gs.map((g) => feature(topo, g)) })
const pen = geoConicConformal().rotate([3, 0]).parallels([37, 43]).fitWidth(W - 2 * M, col(geoms.filter((g) => !esCan(g.id))))
const [[x0, y0], [, y1]] = geoPath(pen).bounds(col(geoms.filter((g) => !esCan(g.id))))
pen.translate([pen.translate()[0] - x0 + M, pen.translate()[1] - y0 + M])
const altoPen = y1 - y0 + M
// Canarias a la misma escala, abajo a la izquierda, como en los mapas oficiales
const can = geoConicConformal().rotate([15.7, 0]).parallels([27, 30]).scale(pen.scale())
const bc = geoPath(can).bounds(col(geoms.filter((g) => esCan(g.id))))
const cy = altoPen + 24
can.translate([can.translate()[0] - bc[0][0] + M + 6, can.translate()[1] - bc[0][1] + cy])
const cw = bc[1][0] - bc[0][0], ch = bc[1][1] - bc[0][1]
const H = Math.ceil(cy + ch + M + 14)

const r1 = (n) => Math.round(n * 10) / 10
// Ceuta y Melilla no se verían a escala: se amplían y se colocan bajo la costa andaluza, sobre el recuadro de Canarias
const ciudad = (id, x, y) => geoConicConformal().rotate([4, 0]).parallels([35, 36])
  .fitExtent([[x - 36, y - 28], [x + 36, y + 28]], col(geoms.filter((g) => g.id === id)))
const yCiudad = cy - 82
const ciudades = { 51: ciudad('51', 352, yCiudad), 52: ciudad('52', 448, yCiudad) }
const rotulos = [['Ceuta', 352, '18', '51'], ['Melilla', 448, '19', '52']].map(([t, x, ccaa, provincia]) => ({ t, x, ccaa, provincia, y: r1(yCiudad + 62) }))
const una = (gs) => {
  const g = merge(topo, gs), proy = ciudades[gs[0].id] ?? (esCan(gs[0].id) ? can : pen), path = geoPath(proy).digits(1)
  const mayor = g.coordinates.map((c) => ({ type: 'Polygon', coordinates: c })).sort((a, b) => geoArea(b) - geoArea(a))[0]
  return { d: path(g), c: path.centroid(mayor).map(r1) }
}
const de = (ids) => una(geoms.filter((g) => ids.includes(g.id)))
const nivel = (nombres, ids) => Object.fromEntries(Object.keys(nombres).sort().map((k) =>
  [k, { n: Array.isArray(nombres[k]) ? nombres[k][0] : nombres[k], ...de(ids(k)) }]))
const provincia = nivel(PROVINCIAS, (k) => [k]), ccaa = nivel(CCAA, provinciasDe)
const silueta = geoPath(pen).digits(1)(merge(topo, geoms.filter((g) => !esCan(g.id) && +g.id < 51))) + ccaa['05'].d + ccaa['18'].d + ccaa['19'].d
const marco = `M${M - 8},${r1(cy - 12)}H${r1(M + cw + 20)}V${H - 6}`
const out = { w: W, h: H, silueta, marco, rotulos, ccaa, provincia }
writeFileSync(new URL('../src/data/mapa.json', import.meta.url), JSON.stringify(out))
console.log(W, H, `${JSON.stringify(out).length >> 10} KB`)
