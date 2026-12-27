import { readdirSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

const API = process.env.API_URL ?? 'http://localhost:3000'
const BACKEND = [
  '/v1',
  '/auth',
  '/mcp',
  '/hooks',
  '/bot',
  '/docs',
  '/openapi.json',
  '/manifest.webmanifest',
  '/health',
]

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

/** Tải tiếng Việt song song với mã app, thay vì đợi mã chạy rồi mới hỏi. */
const preloadWords = (): Plugin => ({
  name: 'preload-words',
  apply: 'build',
  transformIndexHtml: {
    order: 'post',
    handler: (_html, { bundle = {} }) =>
      Object.values(bundle).flatMap((file) =>
        file.type === 'chunk' && file.facadeModuleId?.endsWith('/i18n/src/vi.ts')
          ? [
              {
                tag: 'link',
                attrs: { rel: 'modulepreload', href: `/${file.fileName}`, crossorigin: true },
              },
            ]
          : [],
      ),
  },
})

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    pdfAssets(),
    preloadWords(),
    VitePWA({
      registerType: 'autoUpdate',
      // Máy chủ tự làm manifest, vì tên và biểu tượng app theo từng tổ chức.
      manifest: false,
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
          // Bản đồ nặng gần 1 MB, chỉ tải khi có người mở.
          '**/{maplibre,map,pick-map}*',
          '**/{novnc,rfb,screen-panel}*',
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
  build: {
    target: 'es2023',
    rolldownOptions: {
      // Đặt tên riêng cho phần bản đồ để `globIgnores` nhận ra và không tải sẵn.
      output: {
        codeSplitting: {
          groups: [
            { name: 'maplibre', test: /node_modules[\\/](maplibre-gl|supercluster|kdbush)[\\/]/ },
          ],
        },
      },
    },
  },
})
