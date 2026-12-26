// Genera public/og.png (1200 × 630), la imagen de vista previa para redes, a partir de la web compilada.
//   npm run build && npm run og
import { chromium } from 'playwright-core'
import { preview } from 'vite'
await preview({ preview: { port: 4320 }, logLevel: 'error' })
const nav = await chromium.launch({ channel: 'chrome' })
const p = await nav.newPage({ viewport: { width: 1200, height: 630 }, colorScheme: 'light' })
await p.goto('http://localhost:4320/#i=pib&n=provincia')
await p.waitForSelector('.regiones path')
await p.addStyleTag({ content: `
  header, aside, .titulo, .leyenda { display: none !important; }
  .app { display: block !important; height: 630px !important; }
  main { position: absolute; inset: 0; padding: 0 !important; display: block !important; }
  .lienzo { position: absolute; right: 36px; top: 18px; width: 600px; height: 596px; display: grid !important; container-type: size !important; margin: 0 !important; }
  .mapa { width: min(100cqw, 100cqh * var(--prop)) !important; }
  .og { position: absolute; left: 64px; top: 0; height: 630px; width: 480px; display: flex; flex-direction: column; justify-content: center; }
  .og h1 { font-size: 76px; line-height: 1; letter-spacing: -.035em; margin: 0 0 24px; }
  .og p { font-size: 29px; line-height: 1.35; color: var(--tinta2); text-wrap: balance; }` })
await p.evaluate(() => {
  const d = document.createElement('div')
  d.className = 'og'
  d.innerHTML = '<h1>España, región a región</h1><p>Paro, renta, vivienda y población en un mapa interactivo con datos del INE.</p>'
  document.body.append(d)
})
await p.waitForTimeout(900)
await p.screenshot({ path: 'public/og.png' })
await Promise.race([nav.close(), new Promise((r) => setTimeout(r, 3000))])
process.exit(0)
