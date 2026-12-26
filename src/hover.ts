import { useSyncExternalStore } from 'react'

// El hover vive fuera del estado de React: cambiar de región no vuelve a renderizar el mapa ni la lista.
let actual: string | null = null
const oyentes = new Set<() => void>()
export const hover = {
  get: () => actual,
  set(c: string | null) {
    if (c === actual) return
    actual = c
    oyentes.forEach((f) => f())
  },
  sub(f: () => void) { oyentes.add(f); return () => { oyentes.delete(f) } },
}
export const useHover = () => useSyncExternalStore(hover.sub, hover.get)
