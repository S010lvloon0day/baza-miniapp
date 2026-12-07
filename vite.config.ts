import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { fileURLToPath } from 'node:url'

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
  plugins: [react()],
})
