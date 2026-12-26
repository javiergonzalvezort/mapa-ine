import { CCAA, PROVINCIAS, provinciasDe } from './territorios.mjs'

const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic']
export const CODIGOS = { ccaa: Object.keys(CCAA), provincia: Object.keys(PROVINCIAS) }

export function periodo(anyo, p = '') {
  p = (p ?? '').trim()
  let m
  if ((m = /^M(\d+)$/.exec(p))) return `${MESES[m[1] - 1]} ${anyo}`
  if ((m = /^T(\d)$/.exec(p))) return `${m[1]}.º trim. ${anyo}`
  if (p && p !== 'A' && p !== 'Anual') return `${p} ${anyo}`
  return String(anyo)
}

// Provincia y comunidad antes que nacional: otras variables también contienen "Total".
function territorio(meta) {
  for (const m of meta ?? []) {
    const v = m.T3_Variable ?? ''
    if (v.includes('Provincia')) return ['provincia', m.Codigo]
    if (v.includes('Comunidad') || v.includes('Autónoma')) return ['ccaa', m.Codigo]
  }
  return ['nacional', '00']
}

const fechaDe = (d) => (d.Fecha == null ? Date.UTC(d.Anyo, 0, 1) : new Date(d.Fecha).getTime())

/** Series del INE -> { periodos, ultimo, espana, valores: { codigo: [...] } } con el mismo eje temporal. */
export function alinear(series, nivel) {
  const eje = new Map(), por = new Map()
  const meter = (clave, s) => {
    if (por.has(clave)) throw new Error(`más de una serie para ${clave}: ${s.Nombre}`)
    const m = new Map()
    for (const d of s.Data ?? []) {
      const f = fechaDe(d)
      eje.set(f, periodo(d.Anyo, d.T3_Periodo))
      if (d.Valor != null && !d.Secreto) m.set(f, d.Valor)
    }
    por.set(clave, m)
  }
  const resto = []
  for (const s of series) {
    const [n, c] = territorio(s.MetaData)
    if (n === 'nacional' || n === nivel) meter(n === 'nacional' ? 'espana' : c, s)
    else resto.push([n, c, s])
  }
  // Madrid, Asturias... a veces solo vienen como comunidad (o como provincia): es el mismo territorio.
  for (const [n, c, s] of resto) {
    const eq = n === 'ccaa' ? (provinciasDe(c).length === 1 ? provinciasDe(c)[0] : null)
      : (PROVINCIAS[c] && provinciasDe(PROVINCIAS[c][1]).length === 1 ? PROVINCIAS[c][1] : null)
    if (eq && !por.has(eq)) meter(eq, s)
  }
  const fechas = [...eje.keys()].sort((a, b) => a - b)
  const fila = (m) => fechas.map((f) => m?.get(f) ?? null)
  const valores = {}
  for (const c of CODIGOS[nivel]) if (por.get(c)?.size) valores[c] = fila(por.get(c))
  return cerrar({ periodos: fechas.map((f) => eje.get(f)), espana: fila(por.get('espana')), valores })
}

/** Último periodo común: el INE a veces publica antes el dato nacional que el regional. */
export function cerrar(s) {
  const filas = Object.values(s.valores)
  let u = s.periodos.length - 1
  while (u > 0 && filas.filter((v) => v[u] != null).length < filas.length * 0.9) u--
  const corta = (v) => v.slice(0, u + 1)
  return { periodos: corta(s.periodos), ultimo: u, espana: corta(s.espana),
    valores: Object.fromEntries(Object.entries(s.valores).map(([k, v]) => [k, corta(v)])) }
}

export function sumarProvincias(s) {
  const valores = {}
  for (const c of CODIGOS.ccaa) {
    const ps = provinciasDe(c).map((p) => s.valores[p])
    if (ps.every(Boolean)) valores[c] = s.periodos.map((_, i) => ps.some((v) => v[i] == null) ? null : ps.reduce((a, v) => a + v[i], 0))
  }
  return cerrar({ ...s, valores })
}

export function movil12(s) {
  const f = (v) => v.map((_, i) => {
    const w = v.slice(i - 11, i + 1)
    return i < 11 || w.some((x) => x == null) ? null : w.reduce((a, b) => a + b, 0)
  }).slice(11)
  return cerrar({ periodos: s.periodos.slice(11), espana: f(s.espana),
    valores: Object.fromEntries(Object.entries(s.valores).map(([k, v]) => [k, f(v)]).filter(([, v]) => v.some((x) => x != null))) })
}

export function problemas(indicadores, catalogo, previa) {
  const out = []
  for (const i of indicadores) {
    const c = catalogo.find((x) => x.id === i.id)
    for (const [nivel, s] of Object.entries(i.niveles)) {
      const omit = c.sinDatos?.[nivel] ?? []
      const faltan = CODIGOS[nivel].filter((k) => !omit.includes(k) && s.valores[k]?.[s.ultimo] == null)
      if (faltan.length) out.push(`${i.id}/${nivel}: sin dato en ${s.periodos[s.ultimo]}: ${faltan}`)
      if (s.espana[s.ultimo] == null) out.push(`${i.id}/${nivel}: falta el dato de España`)
      if (c.suma && s.espana[s.ultimo] != null) {
        const t = Object.values(s.valores).reduce((a, v) => a + (v[s.ultimo] ?? 0), 0)
        if (Math.abs(t / s.espana[s.ultimo] - 1) > 0.001) out.push(`${i.id}/${nivel}: la suma (${t}) no cuadra con España (${s.espana[s.ultimo]})`)
      }
      const antes = previa?.indicadores.find((x) => x.id === i.id)?.niveles[nivel]
      const p = antes?.periodos[antes.ultimo]
      if (p && !s.periodos.includes(p)) out.push(`${i.id}/${nivel}: retrocede respecto a ${p}`)
    }
  }
  return out
}
