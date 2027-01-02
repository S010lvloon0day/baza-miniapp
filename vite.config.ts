import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { fileURLToPath } from 'node:url'
import fs from 'node:fs'
// @ts-expect-error — модуль сборки без типов
import { i18nPlugin } from './i18n/transform.mjs'

const enDict = () => 'window.__EN=' + JSON.stringify(JSON.parse(fs.readFileSync(fileURLToPath(new URL('./i18n/en.json', import.meta.url)), 'utf8'))).replace(/</g, '\\u003c')

const base = process.env.VITE_BASE_PATH || '/baza-miniapp/'

export default defineConfig({
  base,
  build: {
    outDir: 'docs',
    rollupOptions: {
      input: {
        main: fileURLToPath(new URL('./index.html', import.meta.url)),
        chat: fileURLToPath(new URL('./chat.html', import.meta.url)),   // лёгкий вход «только чат» для хаба
      },
    },
  },
  define: { __BUILD_ID__: JSON.stringify(Date.now().toString(36)) },
  plugins: [i18nPlugin(), react(), { name: 's010-en-dict', generateBundle() { (this as any).emitFile({ type: 'asset', fileName: 'en.js', source: enDict() }) } }],
})
