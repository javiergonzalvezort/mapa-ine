import { readFileSync } from 'node:fs'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'

// La foto de datos se publica junto a la web (dist/datos.json) y la página la descarga al abrirse:
// así quien la sirva puede poner datos más nuevos sin volver a compilar (el Space de Hugging Face lo hace).
const datos = (): Plugin => ({
  name: 'datos-json',
  generateBundle() {
    this.emitFile({ type: 'asset', fileName: 'datos.json', source: readFileSync('src/data/datos.json', 'utf8') })
  },
})

// base './': la misma compilación funciona en la raíz (Vercel) y en una subcarpeta (/mapa/ en el Space).
export default defineConfig({ base: './', plugins: [react(), datos()], build: { target: 'es2022' } })
