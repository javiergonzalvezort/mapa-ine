import { memo, useEffect, useLayoutEffect, useRef } from 'react'
import { frente, mapa, num, pct, type Vista } from './datos'
import { Chispa } from './Graficos'
import { hover, useHover } from './hover'

const GROSOR = 12 // canto del relieve, en unidades del mapa
const LEVANTA = 9
const caja = `0 0 ${mapa.w} ${mapa.h}`
const capas = Array.from({ length: GROSOR / 2 }, (_, i) => GROSOR - i * 2)

const Base = memo(function Base({ vista }: { vista: Vista }) {
  const regiones = mapa[vista.nivel]
  return (
    <svg viewBox={caja} className="capa base" aria-hidden="true">
      <defs>
        <path id="silueta" d={mapa.silueta} />
        <filter id="sombra" x="-10%" y="-10%" width="120%" height="125%"><feGaussianBlur stdDeviation="16" /></filter>
        <pattern id="sin-dato" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width="7" height="7" className="sd-fondo" /><rect width="2" height="7" className="sd-raya" />
        </pattern>
      </defs>
      <use href="#silueta" y={34} className="sombra" filter="url(#sombra)" />
      <path d={mapa.marco} className="marco" />
      {mapa.rotulos.map((r) => <text key={r.t} x={r.x} y={r.y} className="rotulo">{r.t}</text>)}
      {capas.map((y) => <use key={y} href="#silueta" y={y} className="canto" />)}
      {/* Zona sensible amplia: Ceuta y Melilla son pequeñas y de forma irregular */}
      {mapa.rotulos.map((r) => <rect key={r.t} data-c={r[vista.nivel]} x={r.x - 44} y={r.y - 98} width="88" height="106" className="zona" />)}
      <g key={vista.nivel} className="regiones">
        {Object.entries(regiones).map(([c, r]) => {
          const f = vista.fila.get(c)
          return <path key={c} data-c={c} d={r.d} className={f ? `q${f.clase}` : 'sd'} style={{ transitionDelay: `${Math.round(r.c[0] * 0.22)}ms` }} />
        })}
      </g>
    </svg>
  )
})

const Marcas = memo(function Marcas({ vista, fijas }: { vista: Vista; fijas: string[] }) {
  return (
    <svg viewBox={caja} className="capa marcas" aria-hidden="true">
      {fijas.map((c) => <path key={c} d={mapa[vista.nivel][c].d} className="contorno" />)}
      {fijas.map((c, i) => {
        const [x, y] = mapa[vista.nivel][c].c
        return <g key={c} transform={`translate(${x},${y})`}><circle r="15" className={`chapa s${i + 1}`} /><text dy="6" className="chapa-n">{i + 1}</text></g>
      })}
    </svg>
  )
})

/** La región levantada se pinta en un SVG aparte: el mapa grande de debajo no se repinta. */
function Levantada({ vista }: { vista: Vista }) {
  const g = useRef<SVGGElement>(null)
  useLayoutEffect(() => {
    const pinta = () => {
      const el = g.current!, c = hover.get(), r = c && mapa[vista.nivel][c]
      if (!r) { el.style.display = 'none'; return }
      const f = vista.fila.get(c)
      el.style.display = ''
      for (const p of el.children) p.setAttribute('d', r.d)
      el.lastElementChild!.setAttribute('class', `tapa ${f ? `q${f.clase}` : 'sd'}`)
      if (!matchMedia('(prefers-reduced-motion: reduce)').matches)
        el.animate([{ transform: 'translateY(0)' }, { transform: `translateY(${-LEVANTA}px)` }], { duration: 140, easing: 'cubic-bezier(.2,.9,.3,1.3)' })
    }
    pinta()
    return hover.sub(pinta)
  }, [vista])
  return (
    <svg viewBox={caja} className="capa levantada" aria-hidden="true">
      <g ref={g} style={{ transform: `translateY(${-LEVANTA}px)`, display: 'none' }}>
        {[9, 7, 5, 3, 1].map((y) => <path key={y} className="canto-alto" transform={`translate(0,${y})`} />)}
        <path className="tapa" />
      </g>
    </svg>
  )
}

function Ficha({ vista, fijas }: { vista: Vista; fijas: string[] }) {
  const c = useHover()
  if (!c || !mapa[vista.nivel][c]) return null
  const f = vista.fila.get(c), { ind } = vista
  return (
    <>
      <p className="ficha-n">{mapa[vista.nivel][c].n}</p>
      {f ? (
        <>
          <p className="ficha-v">{num(f.valor, ind.dec)}<span>{pct(ind) || ` ${ind.unidad}`}</span></p>
          <p className="ficha-t">{f.puesto}.º de {vista.filas.length} · {frente(vista, f)}</p>
          <Chispa serie={vista.serie} codigo={c} />
          <p className="pista"><span className="raton">Clic</span><span className="dedo">Toca otra vez</span> para {fijas.includes(c) ? 'quitarla de la comparación' : 'comparar'}</p>
        </>
      ) : <p className="ficha-t">El INE no publica este dato aquí.</p>}
    </>
  )
}

export function Mapa({ vista, fijas, alternar }: { vista: Vista; fijas: string[]; alternar: (c: string) => void }) {
  const zona = useRef<HTMLDivElement>(null), ficha = useRef<HTMLDivElement>(null)
  const recien = useRef(false) // en táctil, el primer toque enseña y el segundo fija

  useEffect(() => {
    const z = zona.current!, t = ficha.current!
    const colocar = (x: number, y: number) => {
      const w = 236, h = t.offsetHeight, W = z.clientWidth
      const izq = x + 22 + w > W ? Math.max(4, x - w - 18) : x + 22
      t.style.transform = `translate3d(${Math.min(izq, Math.max(4, W - w - 4))}px,${Math.max(4, y - h - 14)}px,0)`
    }
    const mueve = (e: PointerEvent) => {
      const c = (e.target as Element).getAttribute?.('data-c') ?? null
      if (e.type === 'pointerdown') recien.current = e.pointerType !== 'mouse' && c !== hover.get()
      else if (e.pointerType !== 'mouse') return
      hover.set(c)
      const r = z.getBoundingClientRect()
      if (c) colocar(e.clientX - r.left, e.clientY - r.top)
    }
    const sale = (e: PointerEvent) => { if (e.pointerType === 'mouse') hover.set(null) }
    // Desde la lista (teclado o ratón) la ficha se coloca sobre la región
    const lista = () => {
      const c = hover.get()
      t.dataset.ver = c ? '1' : ''
      if (!c || z.matches(':hover')) return
      const r = mapa[vista.nivel][c], s = z.querySelector('svg')!
      if (!r) return
      const m = s.getScreenCTM()!, b = z.getBoundingClientRect()
      colocar(r.c[0] * m.a + m.e - b.left, r.c[1] * m.d + m.f - b.top)
    }
    const fuera = (e: PointerEvent) => { if (!z.contains(e.target as Node)) hover.set(null) }
    document.addEventListener('pointerdown', fuera)
    z.addEventListener('pointermove', mueve)
    z.addEventListener('pointerdown', mueve)
    z.addEventListener('pointerleave', sale)
    const baja = hover.sub(lista)
    return () => {
      document.removeEventListener('pointerdown', fuera)
      z.removeEventListener('pointermove', mueve); z.removeEventListener('pointerdown', mueve)
      z.removeEventListener('pointerleave', sale); baja()
    }
  }, [vista])

  return (
    <div className="mapa" ref={zona} style={{ aspectRatio: `${mapa.w} / ${mapa.h}`, '--prop': mapa.w / mapa.h } as React.CSSProperties}
      onClick={(e) => { const c = (e.target as Element).getAttribute('data-c'); if (c && !recien.current) alternar(c) }}>
      <Base vista={vista} />
      <Marcas vista={vista} fijas={fijas} />
      <Levantada vista={vista} />
      <div className="ficha" ref={ficha} aria-hidden="true"><Ficha vista={vista} fijas={fijas} /></div>
    </div>
  )
}

export function Leyenda({ vista }: { vista: Vista }) {
  const c = useHover()
  const clase = c ? vista.fila.get(c)?.clase : undefined
  return (
    <div className="leyenda">
      <div className="tramos">
        {Array.from({ length: vista.cortes.length + 1 }, (_, i) => <i key={i} className={`t${i}${i === clase ? ' on' : ''}`} />)}
      </div>
      <div className="cortes">{vista.cortes.map((v, i) => <span key={i}>{cortaLeyenda(v, vista)}</span>)}</div>
      {vista.filas.length < Object.keys(mapa[vista.nivel]).length && <p className="sin"><i />Sin dato</p>}
    </div>
  )
}
const cortaLeyenda = (v: number, { ind }: Vista) =>
  v >= 1e6 ? `${num(v / 1e6, 1)} M` : v >= 1e4 && ind.total ? `${num(v / 1e3, 0)} mil` : num(v, ind.dec) + pct(ind)
