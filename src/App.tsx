import { memo, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { actualizado, corta, grupos, indicadores, mapa, nacional, num, pct, porId, vista as calcular, type Nivel, type Vista } from './datos'
import { Evolucion } from './Graficos'
import { hover } from './hover'
import { Leyenda, Mapa } from './Mapa'

const MAX = 3
// Dentro del Space de Hugging Face la web va en un iframe (/mapa/?space): el enlace a las preguntas abre la otra pestaña.
const EN_SPACE = new URLSearchParams(location.search).has('space')
const SPACE = 'https://huggingface.co/spaces/JavierGO123/ask-to-INE'
// Mismo indicador con otra clave en Pregunta al INE
const CLAVE_SPACE: Record<string, string> = { mayores: 'envejecimiento', pib: 'pib_pc', coste: 'coste_laboral' }

/** Enlace a Pregunta al INE con el indicador y las regiones elegidas, para seguir con preguntas. */
function aPregunta(id: string, nivel: Nivel, fijas: string[]) {
  const q = new URLSearchParams({ i: CLAVE_SPACE[id] ?? id, n: nivel })
  if (fijas.length) q.set('t', fijas.map((c) => `${nivel === 'ccaa' ? 'ccaa' : 'prov'}:${c}`).join(','))
  return `${EN_SPACE ? '../' : SPACE}?${q}`.replaceAll('%3A', ':').replaceAll('%2C', ',')
}
type Estado = { ind: string; nivel: Nivel; fijas: Record<Nivel, string[]> }

function leer(): Estado {
  const q = new URLSearchParams(location.hash.slice(1))
  const nivel: Nivel = q.get('n') === 'provincia' ? 'provincia' : 'ccaa'
  const fijas: Estado['fijas'] = { ccaa: [], provincia: [] }
  fijas[nivel] = [...new Set((q.get('c') ?? '').split('-'))].filter((c) => Object.hasOwn(mapa[nivel], c)).slice(0, MAX)
  return { ind: porId.has(q.get('i') ?? '') ? q.get('i')! : 'paro', nivel, fijas }
}

const Ranking = memo(function Ranking({ vista, fijas, alternar }: { vista: Vista; fijas: string[]; alternar: (c: string) => void }) {
  const ol = useRef<HTMLOListElement>(null)
  useLayoutEffect(() => {
    let antes: Element | null = null
    const marca = () => {
      antes?.classList.remove('on')
      const c = hover.get()
      antes = c ? ol.current!.querySelector(`[data-r="${c}"]`) : null
      antes?.classList.add('on')
    }
    marca()
    return hover.sub(marca)
  }, [vista])
  const max = Math.max(...vista.filas.map((f) => f.valor)), min = Math.min(0, ...vista.filas.map((f) => f.valor))
  return (
    <ol className="ranking" ref={ol}>
      {vista.filas.map((f) => (
        <li key={f.codigo}>
          <button data-r={f.codigo} aria-pressed={fijas.includes(f.codigo)} onClick={() => alternar(f.codigo)}
            onPointerEnter={(e) => e.pointerType === 'mouse' && hover.set(f.codigo)} onPointerLeave={() => hover.set(null)}
            onFocus={(e) => e.currentTarget.matches(':focus-visible') && hover.set(f.codigo)} onBlur={() => hover.set(null)}>
            <span className="p">{f.puesto}</span><span className="n">{f.nombre}</span>
            <span className="v">{num(f.valor, vista.ind.dec)}{pct(vista.ind)}</span>
            <i className="barra"><b className={`t${f.clase}`} style={{ width: `${Math.max(0.5, ((f.valor - min) / (max - min || 1)) * 100)}%` }} /></i>
          </button>
        </li>
      ))}
    </ol>
  )
})

function Comparador({ vista, fijas, quitar, elegir }: { vista: Vista; fijas: string[]; quitar: (c: string) => void; elegir: (id: string) => void }) {
  const { nivel } = vista
  if (!fijas.length) return <p className="vacio">Haz clic en el mapa para elegir hasta {MAX} regiones y compararlas.</p>
  return (
    <>
      <ul className="fijas">
        {fijas.map((c, i) => <li key={c}><i className={`s${i + 1}`}>{i + 1}</i>{mapa[nivel][c].n}
          <button onClick={() => quitar(c)} aria-label={`Quitar ${mapa[nivel][c].n}`}>×</button></li>)}
      </ul>
      <Evolucion vista={vista} fijas={fijas} />
      <table>
        <thead><tr><th scope="col">Último dato</th>{fijas.map((c, i) => <th key={c} scope="col"><i className={`s${i + 1}`} aria-hidden="true">{i + 1}</i><span className="oculto">{mapa[nivel][c].n}</span></th>)}<th scope="col">España<small>M media, T total</small></th></tr></thead>
        <tbody>
          {indicadores.filter((x) => x.niveles[nivel]).map((x) => {
            const v = calcular(x, nivel)
            return (
              <tr key={x.id} className={x.id === vista.ind.id ? 'on' : ''}>
                <th scope="row"><button onClick={() => elegir(x.id)}>{x.corto}</button><small>{x.unidad}</small></th>
                {fijas.map((c) => <td key={c}>{v.fila.has(c) ? corta(v.fila.get(c)!.valor, x) : <abbr title="Sin dato">–</abbr>}</td>)}
                <td className="es">{corta(v.espana, x)}<sup><abbr title={nacional(x)}>{x.total ? 'T' : 'M'}</abbr></sup></td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </>
  )
}

export function App() {
  const [e, setE] = useState(leer)
  const [tab, setTab] = useState<'ranking' | 'comparar'>(e.fijas[e.nivel].length ? 'comparar' : 'ranking')
  const ind = porId.get(e.ind)!
  const nivel: Nivel = ind.niveles[e.nivel] ? e.nivel : 'ccaa' // si no hay dato provincial, se enseña por comunidad
  const v = calcular(ind, nivel), fijas = e.fijas[nivel]

  useEffect(() => {
    const q = new URLSearchParams({ i: e.ind, n: nivel, ...(fijas.length ? { c: fijas.join('-') } : {}) })
    history.replaceState(null, '', `#${q}`)
  }, [e.ind, nivel, fijas])
  useEffect(() => {
    const f = () => {
      const n = leer()
      setE(n)
      setTab(n.fijas[n.nivel].length ? 'comparar' : 'ranking')
    }
    addEventListener('hashchange', f)
    return () => removeEventListener('hashchange', f)
  }, [])

  const elegir = (id: string) => setE((s) => ({ ...s, ind: id }))
  const alternar = (c: string) => {
    const esta = fijas.includes(c)
    const nuevas = esta ? fijas.filter((x) => x !== c) : [...fijas.slice(fijas.length >= MAX ? 1 : 0), c]
    setE((s) => ({ ...s, fijas: { ...s.fijas, [nivel]: nuevas } }))
    if (!esta) setTab('comparar')
    else if (!nuevas.length) setTab('ranking')
  }
  const cambiarNivel = (n: Nivel) => { hover.set(null); setE((s) => ({ ...s, nivel: n })) }

  return (
    <div className="app">
      <header>
        <h1>España, región a región</h1>
        <label className="movil">Indicador
          <select value={ind.id} onChange={(x) => elegir(x.target.value)}>
            {grupos.map((g) => <optgroup key={g} label={g}>{indicadores.filter((x) => x.grupo === g).map((x) => <option key={x.id} value={x.id}>{x.corto}</option>)}</optgroup>)}
          </select>
        </label>
        <nav aria-label="Indicadores">
          {grupos.map((g) => (
            <div key={g}><h2>{g}</h2>
              {indicadores.filter((x) => x.grupo === g).map((x) => <button key={x.id} aria-pressed={x.id === ind.id} onClick={() => elegir(x.id)}>{x.corto}</button>)}
            </div>
          ))}
        </nav>
      </header>

      <main>
        <div className="titulo">
          <div><h2>{ind.nombre}</h2><p>{ind.desc}</p></div>
          <div className="nivel" role="group" aria-label="Nivel del mapa">
            <button aria-pressed={nivel === 'ccaa'} onClick={() => cambiarNivel('ccaa')}>Comunidades</button>
            <button aria-pressed={nivel === 'provincia'} disabled={!ind.niveles.provincia} onClick={() => cambiarNivel('provincia')}
              title={ind.niveles.provincia ? undefined : 'Este indicador solo está por comunidades'}>Provincias</button>
          </div>
        </div>
        <div className="lienzo"><Mapa vista={v} fijas={fijas} alternar={alternar} /></div>
        <Leyenda vista={v} />
      </main>

      <aside>
        <div className="espana">
          <p>{nacional(ind)}, {v.periodo}</p>
          <p className="cifra">{num(v.espana, ind.dec)}<span>{pct(ind) || ` ${ind.unidad}`}</span></p>
          <a className="preguntar" href={aPregunta(ind.id, nivel, fijas)} target={EN_SPACE ? '_parent' : '_blank'} rel="noreferrer">
            {fijas.length ? `Pregunta al INE por ${fijas.length === 1 ? mapa[nivel][fijas[0]].n : 'estas regiones'}` : 'Pregunta al INE por este dato'} →</a>
        </div>
        <div className="tabs" role="group" aria-label="Panel">
          <button aria-pressed={tab === 'ranking'} onClick={() => setTab('ranking')}>Ranking</button>
          <button aria-pressed={tab === 'comparar'} onClick={() => setTab('comparar')}>Comparar{fijas.length ? ` (${fijas.length})` : ''}</button>
        </div>
        <div className="panel">
          {tab === 'ranking' ? <Ranking vista={v} fijas={fijas} alternar={alternar} /> : <Comparador vista={v} fijas={fijas} quitar={alternar} elegir={elegir} />}
        </div>
        <footer>
          {!ind.total && <p>La media de España es el dato nacional que publica el INE, no el promedio simple de las regiones.</p>}
          {ind.nota && <p>{ind.nota}</p>}
          <p>Fuente: INE, {ind.op}, <a href={`https://www.ine.es/jaxiT3/Tabla.htm?t=${v.serie.tabla}`} target="_blank" rel="noreferrer">tabla {v.serie.tabla}</a>. Descargado el {actualizado.split('-').reverse().join('/')}.</p>
          <p>Proyecto independiente, sin relación con el INE. Límites: IGN (CC BY 4.0). Ceuta y Melilla, ampliadas.</p>
        </footer>
      </aside>
    </div>
  )
}
