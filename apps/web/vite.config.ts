import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

const API = process.env.API_URL ?? 'http://localhost:3000'
const BACKEND = ['/v1', '/auth', '/mcp', '/hooks', '/docs', '/openapi.json', '/health']

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      manifest: {
        name: 'Simple',
        short_name: 'Simple',
        start_url: '/',
        display: 'standalone',
        lang: 'vi',
        icons: [{ src: '/icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' }],
      },
      workbox: {
        // Chỉ lưu vỏ app. Dữ liệu và file luôn đi qua API để kiểm tra quyền.
        globPatterns: ['**/*.{js,css,html,svg,woff2}'],
        globIgnores: ['**/*-ext-*', '**/pdf*'],
        navigateFallbackDenylist: [
          ...BACKEND.map((path) => new RegExp(`^${path.replace('.', '\\.')}`)),
          /^\/ws/,
        ],
      },
    }),
  ],
  server: {
    port: 8080,
    proxy: {
      ...Object.fromEntries(BACKEND.map((path) => [path, API])),
      '/ws': { target: API, ws: true },
    },
  },
  build: { target: 'es2023' },
})
