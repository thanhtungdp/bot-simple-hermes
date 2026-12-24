import { readdirSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

const API = process.env.API_URL ?? 'http://localhost:3000'
const BACKEND = ['/v1', '/auth', '/mcp', '/hooks', '/docs', '/openapi.json', '/health']

/** Bảng mã, phông chuẩn và bộ giải mã ảnh của trình xem PDF, chỉ tải khi một file cần tới. */
const pdfAssets = (): Plugin => ({
  name: 'pdf-assets',
  apply: 'build',
  generateBundle() {
    const root = dirname(createRequire(import.meta.url).resolve('pdfjs-dist/package.json'))
    for (const folder of ['cmaps', 'standard_fonts', 'wasm']) {
      for (const file of readdirSync(join(root, folder))) {
        const source = readFileSync(join(root, folder, file))
        this.emitFile({ type: 'asset', fileName: `assets/pdf/${folder}/${file}`, source })
      }
    }
  },
})

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    pdfAssets(),
    VitePWA({
      registerType: 'autoUpdate',
      manifest: {
        name: 'Simple',
        short_name: 'Simple',
        start_url: '/',
        display: 'standalone',
        lang: 'vi',
        icons: [
          { src: '/icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' },
          { src: '/icons/192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: '/icons/512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: '/icons/maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        importScripts: ['/push-worker.js'],
        // Chỉ lưu vỏ app. Dữ liệu và file luôn đi qua API để kiểm tra quyền.
        globPatterns: ['**/*.{js,css,html,svg,woff2}'],
        globIgnores: [
          'push-worker.js',
          '**/*-ext-*',
          '**/pdf*',
          '**/pdf/**',
          '**/sheet*',
          // Kiểu chữ tùy chọn, chỉ tải khi có người chọn.
          '**/{lexend,roboto,noto-serif}-*.woff2',
        ],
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
  worker: { format: 'es' },
  build: { target: 'es2023' },
})
