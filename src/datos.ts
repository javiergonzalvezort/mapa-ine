import mapaJson from './data/mapa.json'

export type Nivel = 'ccaa' | 'provincia'
export type Serie = { periodos: string[]; ultimo: number; tabla: number; espana: (number | null)[]; valores: Record<string, (number | null)[]> }
export type Indicador = {
  id: string; grupo: string; nombre: string; corto: string; unidad: string; dec: number; op: string; desc: string
  nota?: string; total: boolean; niveles: Partial<Record<Nivel, Serie>>
}
export type Region = { n: string; d: string; c: number[] }

type Datos = { actualizado: string; indicadores: Indicador[] }

/** La foto publicada junto a la web; si no se puede descargar (p. ej. con `npm run dev`), la del repo. */
async function cargar(): Promise<Datos> {
  try {
    const r = await fetch('datos.json', { cache: 'no-cache' })
    const d = (await r.json()) as Datos
    if (r.ok && Array.isArray(d.indicadores) && d.indicadores.length) return d
  } catch { /* se usa la copia del repo */ }
  return (await import('./data/datos.json')).default as unknown as Datos
}

export const { actualizado, indicadores } = await cargar()
export const mapa = mapaJson as unknown as { w: number; h: number; silueta: string; marco: string; rotulos: ({ t: string; x: number; y: number } & Record<Nivel, string>)[] } & Record<Nivel, Record<string, Region>>
export const porId = new Map(indicadores.map((i) => [i.id, i]))
export const grupos = [...new Set(indicadores.map((i) => i.grupo))]
export const CLASES = 6

const nf = new Map<number, Intl.NumberFormat>()
export function num(v: number, dec: number) {
  let f = nf.get(dec)
  if (!f) nf.set(dec, (f = new Intl.NumberFormat('es-ES', { minimumFractionDigits: dec, maximumFractionDigits: dec, useGrouping: 'always' as never })))
  return f.format(v)
}
/** Cifra corta para ejes, leyenda y tablas: 6,8 M */
export function corta(v: number, i: Indicador) {
  if (Math.abs(v) >= 1e6) return `${num(v / 1e6, v >= 1e7 ? 0 : 1)} M`
  if (Math.abs(v) >= 1e5) return `${num(v / 1e3, 0)} mil`
  return num(v, i.dec)
}
export const pct = (i: Indicador) => (i.unidad === '%' ? ' %' : '')

export type Fila = { codigo: string; nombre: string; valor: number; puesto: number; clase: number }
export type Vista = { ind: Indicador; nivel: Nivel; serie: Serie; periodo: string; espana: number; filas: Fila[]; fila: Map<string, Fila>; cortes: number[] }

const vistas = new Map<string, Vista>()
/** Todo lo que necesita el mapa para un indicador, calculado una vez: el hover solo consulta un Map. */
export function vista(ind: Indicador, nivel: Nivel): Vista {
  const k = ind.id + nivel
  const ya = vistas.get(k)
  if (ya) return ya
  const serie = ind.niveles[nivel]!
  const pares = Object.keys(mapa[nivel])
    .map((codigo) => ({ codigo, valor: serie.valores[codigo]?.[serie.ultimo] }))
    .filter((x): x is { codigo: string; valor: number } => x.valor != null)
    .sort((a, b) => b.valor - a.valor)
  // Clases con el mismo número de regiones: con una escala lineal Madrid y Barcelona dejarían el resto igual.
  const asc = pares.map((p) => p.valor).reverse()
  const cortes = Array.from({ length: CLASES - 1 }, (_, j) => asc[Math.floor(((j + 1) * asc.length) / CLASES)])
  const filas = pares.map((p) => ({
    ...p, nombre: mapa[nivel][p.codigo].n,
    puesto: pares.findIndex((q) => q.valor === p.valor) + 1,
    clase: cortes.filter((c) => p.valor >= c).length,
  }))
  const v = { ind, nivel, serie, periodo: serie.periodos[serie.ultimo], espana: serie.espana[serie.ultimo]!, filas, fila: new Map(filas.map((f) => [f.codigo, f])), cortes }
  vistas.set(k, v)
  return v
}

/** La cifra nacional es una media en las tasas y un total en los recuentos. */
export const nacional = (i: Indicador) => (i.total ? 'Total de España' : 'Media de España')

export function frente(v: Vista, f: Fila) {
  if (v.ind.total) return `${num((f.valor / v.espana) * 100, 1)} % del total de España`
  const d = f.valor - v.espana
  if (Number(Math.abs(d).toFixed(v.ind.dec)) === 0) return 'Igual que la media de España'
  const sentido = d > 0 ? 'más' : 'menos'
  if (v.ind.unidad === '%') return `${num(Math.abs(d), v.ind.dec)} puntos ${sentido} que la media de España`
  return `${num(Math.abs(d / v.espana) * 100, 0)} % ${sentido} que la media de España`
}
