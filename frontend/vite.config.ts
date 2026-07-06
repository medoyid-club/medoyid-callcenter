import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Порт можно переопределить через переменную окружения PORT.
export default defineConfig({
  plugins: [react()],
  server: {
    port: Number(process.env.PORT) || 5173,
    host: true,
  },
})
