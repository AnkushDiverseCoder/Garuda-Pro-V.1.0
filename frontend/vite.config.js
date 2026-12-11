import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'node:path'

// Garuda Pro — frontend dev server (same port + proxy as Garuda Investment)
export default defineConfig({
  plugins: [react()],
  resolve: { alias: { '@': path.resolve(__dirname, 'src') } },
  server: {
    port: 5200,
    host: true,
    proxy: {
      // Forward API + Kite calls to the Python backend (uvicorn on 8000).
      '/api': { target: 'http://127.0.0.1:8000', changeOrigin: true, timeout: 240000, proxyTimeout: 240000 },
      '/kite': { target: 'http://127.0.0.1:8000', changeOrigin: true },
    },
  },
})
