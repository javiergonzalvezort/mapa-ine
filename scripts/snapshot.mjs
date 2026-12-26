// Descarga la foto de datos del INE, la valida y la escribe en src/data/datos.json.
// Si algo falla no se escribe nada: la web se queda con la foto anterior.
// En una red corporativa con inspección SSL: NODE_OPTIONS=--use-system-ca npm run data
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { CATALOGO } from './catalogo.mjs'
import { alinear, movil12, problemas, sumarProvincias } from './transformar.mjs'

const OUT = new URL('../src/data/datos.json', import.meta.url)
const cache = new Map()

async function pedir(tabla, tv, n) {
  const url = `https://servicios.ine.es/wstempus/js/ES/DATOS_TABLA/${tabla}?` +
    new URLSearchParams([...tv.map((t) => ['tv', t]), ['tip', 'AM'], ['nult', n]])
  for (let i = 0; ; i++) {
    try {
      const r = await fetch(url, { signal: AbortSignal.timeout(60_000) })
      if (!r.ok) throw new Error(`HTTP ${r.status}`)
      const j = await r.json()
      if (!Array.isArray(j)) throw new Error('respuesta inesperada')
      return j
    } catch (e) {
      if (i === 2) throw new Error(`tabla ${tabla}: ${e.message}`)
      await new Promise((s) => setTimeout(s, 1500 * (i + 1)))
    }
  }
}
const datos = (tabla, tv, n) => {
  const k = `${tabla}|${tv}|${n}`
  if (!cache.has(k)) cache.set(k, pedir(tabla, tv, n))
  return cache.get(k)
}

async function indicador(c) {
  const niveles = {}
  for (const nivel of ['ccaa', 'provincia']) {
    const [tabla, tv] = c[nivel] ?? (c.suma ? c.provincia : [])
    if (!tabla) continue
    const base = c.suma ? 'provincia' : nivel
    let s = alinear(await datos(tabla, tv, c.n), base)
    if (c.suma && nivel === 'ccaa') s = sumarProvincias(s)
    if (c.movil12) s = movil12(s)
    niveles[nivel] = { ...s, tabla }
  }
  const { id, grupo, nombre, corto, unidad, dec, op, desc, nota } = c
  return { id, grupo, nombre, corto, unidad, dec, op, desc, nota, total: !!(c.suma || c.total), niveles }
}

const indicadores = []
for (let i = 0; i < CATALOGO.length; i += 4) indicadores.push(...await Promise.all(CATALOGO.slice(i, i + 4).map(indicador)))

const previa = existsSync(OUT) ? JSON.parse(readFileSync(OUT, 'utf8')) : null
const errores = problemas(indicadores, CATALOGO, previa)
for (const i of indicadores) for (const [n, s] of Object.entries(i.niveles))
  console.log(i.id.padEnd(10), n.padEnd(10), String(s.tabla).padEnd(6), s.periodos[s.ultimo], Object.keys(s.valores).length, 'territorios')
if (errores.length) { console.error('\nFoto rechazada:\n- ' + errores.join('\n- ')); process.exit(1) }
if (previa && JSON.stringify(previa.indicadores) === JSON.stringify(JSON.parse(JSON.stringify(indicadores)))) console.log('Sin cambios.')
else writeFileSync(OUT, JSON.stringify({ actualizado: new Date().toISOString().slice(0, 10), indicadores }))
