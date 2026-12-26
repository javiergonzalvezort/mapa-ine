import { useState } from 'react'
import { corta, mapa, nacional, num, pct, type Serie, type Vista } from './datos'

type P = (number | null)[]
const linea = (v: P, x: (i: number) => number, y: (n: number) => number) => {
  let d = '', abre = true
  v.forEach((n, i) => {
    if (n == null) { abre = true; return }
    d += `${abre ? 'M' : 'L'}${x(i).toFixed(1)},${y(n).toFixed(1)}`
    abre = false
  })
  return d
}

export function Chispa({ serie, codigo }: { serie: Serie; codigo: string }) {
  const v = serie.valores[codigo]
  const ns = v.filter((n): n is number => n != null)
  const min = Math.min(...ns), max = Math.max(...ns), W = 208, H = 34, u = v.length - 1
  const x = (i: number) => 3 + (i / u) * (W - 8), y = (n: number) => H - 4 - ((n - min) / (max - min || 1)) * (H - 8)
  return (
    <figure className="chispa">
      <svg viewBox={`0 0 ${W} ${H}`} width={W} height={H}><path d={linea(v, x, y)} /><circle cx={x(u)} cy={y(v[u]!)} r="3" /></svg>
      <figcaption><span>{serie.periodos[v.findIndex((n) => n != null)]}</span><span>{serie.periodos[u]}</span></figcaption>
    </figure>
  )
}

function pasos(min: number, max: number) {
  const bruto = (max - min) / 3 || 1, p = 10 ** Math.floor(Math.log10(bruto))
  const paso = [1, 2, 2.5, 5, 10].map((k) => k * p).find((k) => k >= bruto)!
  const out: number[] = []
  for (let v = Math.ceil(min / paso) * paso; v <= max + 1e-9; v += paso) out.push(Math.abs(v) < paso / 1e6 ? 0 : v)
  return out
}

export function Evolucion({ vista, fijas }: { vista: Vista; fijas: string[] }) {
  const [i, setI] = useState<number | null>(null)
  const { serie, ind, nivel } = vista
  const series = fijas.filter((c) => serie.valores[c]).map((c) => ({ c, n: mapa[nivel][c].n, v: serie.valores[c], s: `s${fijas.indexOf(c) + 1}` }))
  if (!series.length) return <p className="vacio">El INE no publica este dato para las regiones elegidas.</p>
  if (!ind.total) series.push({ c: 'es', n: nacional(ind), v: serie.espana, s: 's0' })
  const ns = series.flatMap((s) => s.v).filter((n): n is number => n != null)
  const W = 340, H = 176, L = 46, R = 8, T = 10, B = 22, u = serie.periodos.length - 1
  let min = Math.min(...ns), max = Math.max(...ns)
  const aire = (max - min || 1) * 0.06; min -= aire; max += aire
  const x = (k: number) => L + (k / u) * (W - L - R), y = (n: number) => T + (1 - (n - min) / (max - min)) * (H - T - B)
  const k = i ?? u
  const mover = (e: React.PointerEvent<SVGSVGElement>) => {
    const b = e.currentTarget.getBoundingClientRect()
    setI(Math.max(0, Math.min(u, Math.round((((e.clientX - b.left) / b.width) * W - L) / (W - L - R) * u))))
  }
  return (
    <figure className="evo">
      <figcaption><strong>{ind.nombre}</strong><span>{serie.periodos[k]}</span></figcaption>
      <ul className="claves">
        {series.map((s) => <li key={s.c}><i className={s.s} /><b>{s.v[k] == null ? 'Sin dato' : corta(s.v[k]!, ind) + pct(ind)}</b> {s.n}</li>)}
      </ul>
      <svg viewBox={`0 0 ${W} ${H}`} onPointerMove={mover} onPointerDown={mover} onPointerLeave={() => setI(null)} role="img"
        aria-label={`Evolución de ${ind.nombre} de ${serie.periodos[0]} a ${serie.periodos[u]}`}>
        {pasos(min, max).map((v) => <g key={v} className="reja"><line x1={L} x2={W - R} y1={y(v)} y2={y(v)} /><text x={L - 6} y={y(v) + 4} textAnchor="end">{v >= 1e5 ? corta(v, ind) : num(v, max - min < 5 ? 1 : 0)}</text></g>)}
        <text x={L} y={H - 5} className="eje">{serie.periodos[0]}</text>
        <text x={W - R} y={H - 5} textAnchor="end" className="eje">{serie.periodos[u]}</text>
        {i != null && <line className="guia" x1={x(k)} x2={x(k)} y1={T} y2={H - B} />}
        {[...series].reverse().map((s) => <path key={s.c} className={`trazo ${s.s}`} d={linea(s.v, x, y)} />)}
        {series.map((s) => s.v[k] != null && <circle key={s.c} className={`punto ${s.s}`} cx={x(k)} cy={y(s.v[k]!)} r="4" />)}
      </svg>
    </figure>
  )
}
