// Mide el hover en Chrome real: tiempo de proceso por movimiento y ritmo de fotogramas, también con la CPU 4 veces más lenta.
//   npm run build && npm run hover -- [carpeta de capturas]
import { chromium } from 'playwright-core'
import { preview } from 'vite'
const dir = process.argv[2]
const srv = await preview({ preview: { port: 4319 }, logLevel: 'error' })
const nav = await chromium.launch({ channel: 'chrome' })
const url = 'http://localhost:4319/'
const errores = []
const abrir = async (opts, hash = '') => {
  const p = await (await nav.newContext(opts)).newPage()
  p.on('pageerror', (e) => errores.push(e.message)); p.on('console', (m) => m.type() === 'error' && errores.push(m.text()))
  await p.goto(url + hash); await p.waitForSelector('.regiones path'); await p.waitForTimeout(500)
  return p
}
const centro = (p, c) => p.evaluate((c) => { const e = document.querySelector(`[data-c="${c}"]`).getBoundingClientRect(); return [e.x + e.width / 2, e.y + e.height / 2] }, c)
const medir = async (freno) => {
  const p = await abrir({ viewport: { width: 1440, height: 860 } }, '#i=paro&n=provincia')
  const cdp = await p.context().newCDPSession(p)
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: freno })
  await p.evaluate(() => {
    window.F = []; window.C = 0; window.L = []; let a = performance.now()
    const t = (n) => { F.push(n - a); a = n; requestAnimationFrame(t) }; requestAnimationFrame(t)
    let n = ''
    new MutationObserver(() => { const x = document.querySelector('.ficha-n')?.textContent; if (x && x !== n) { n = x; C++ } }).observe(document.querySelector('.ficha'), { subtree: true, childList: true, characterData: true })
    // de la llegada del evento al siguiente fotograma ya pintado
    addEventListener('pointermove', (e) => { const s = e.timeStamp; requestAnimationFrame(() => { const m = new MessageChannel(); m.port1.onmessage = () => L.push(performance.now() - s); m.port2.postMessage(0) }) }, true)
  })
  const m = await p.locator('.mapa').boundingBox()
  await p.waitForTimeout(200); await p.evaluate(() => { F.length = 0 })
  for (let k = 0; k < 4; k++) await p.mouse.move(m.x + m.width * (k % 2 ? 0.95 : 0.12), m.y + m.height * (0.15 + k * 0.13), { steps: 90 })
  const r = await p.evaluate(() => { const q = (a, x) => +[...a].sort((x, y) => x - y)[Math.floor(a.length * x)].toFixed(1); return { regiones: C, 'evento→pintado p50 ms': q(L, 0.5), p95: q(L, 0.95), 'fotograma p95 ms': q(F, 0.95), max: q(F, 0.999) } })
  await p.context().close(); return r
}
console.log('arranque  ', await medir(1)); console.log('CPU normal', await medir(1)); console.log('CPU ÷4    ', await medir(4))
if (dir) await Promise.all([
  (async () => { const p = await abrir({ viewport: { width: 1440, height: 860 }, colorScheme: 'light' }); await p.mouse.move(...await centro(p, '07')); await p.waitForTimeout(300); await p.screenshot({ path: `${dir}/1-claro.png` }) })(),
  (async () => { const p = await abrir({ viewport: { width: 1440, height: 860 }, colorScheme: 'dark' }, '#i=alquiler&n=provincia&c=08-28-46'); await p.mouse.move(...await centro(p, '50')); await p.waitForTimeout(300); await p.screenshot({ path: `${dir}/2-oscuro.png` }) })(),
  (async () => { const p = await abrir({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, colorScheme: 'light' }, '#i=renta'); await p.touchscreen.tap(...await centro(p, '02')); await p.waitForTimeout(300); await p.screenshot({ path: `${dir}/3-movil.png` })
    const antes = await p.locator('.contorno').count(); await p.touchscreen.tap(...await centro(p, '02')); await p.waitForTimeout(200)
    console.log('táctil: fijadas tras 1 toque', antes, 'tras 2', await p.locator('.contorno').count(), 'desborde', await p.evaluate(() => document.documentElement.scrollWidth - innerWidth)) })(),
])
console.log('errores', errores)
await Promise.race([nav.close(), new Promise((r) => setTimeout(r, 3000))])
process.exit(errores.length ? 1 : 0)
