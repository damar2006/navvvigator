import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    host: true,  // Разрешает доступ с любых хостов в сети
    port: 5173,
    allowedHosts: 'all' // ЭТА СТРОКА РАЗРЕШАЕТ ЛЮБЫЕ АДРЕСА, ВКЛЮЧАЯ localhost.run
  }
})