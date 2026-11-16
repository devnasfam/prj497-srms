import { fileURLToPath } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

const path = (p: string) => fileURLToPath(new URL(p, import.meta.url))

// In development and preview, /api is proxied to the local API server
// (npm run dev:api), which runs the same handler Vercel runs in production.
const proxy = { '/api': { target: `http://127.0.0.1:${process.env.API_PORT ?? 8787}`, changeOrigin: true } }

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: { alias: { '@': path('./src'), '@shared': path('./shared') } },
  server: { proxy },
  preview: { proxy },
})
