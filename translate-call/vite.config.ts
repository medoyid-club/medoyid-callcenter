import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  root: 'client',
  server: {
    port: 5180,
    host: true,
    proxy: {
      '/ws': { target: 'ws://localhost:3100', ws: true },
      '/api': { target: 'http://localhost:3100' },
    },
  },
  build: {
    outDir: '../dist/client',
    emptyOutDir: true,
  },
})
