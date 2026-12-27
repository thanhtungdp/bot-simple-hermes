import { mkdirSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'

const pathOf = (path: string) => fileURLToPath(new URL(path, import.meta.url))
const OUT = pathOf('../mobile/assets/web/')

/** Gói cả mã và kiểu chữ vào một file duy nhất, để app mở thẳng từ máy mà không cần tải gì. */
const oneFile = (): Plugin => ({
  name: 'one-file',
  enforce: 'post',
  generateBundle(_options, bundle) {
    let script = ''
    let style = ''
    let page = ''
    for (const file of Object.values(bundle)) {
      if (file.type === 'chunk') script += file.code
      else if (file.fileName.endsWith('.css')) style += file.source
      else if (file.fileName.endsWith('.html')) page = String(file.source)
      else throw new Error(`Còn file rời: ${file.fileName}`)
    }
    const html = page
      .replace(/<script type="module"[^>]*><\/script>|<link rel="stylesheet"[^>]*>/g, '')
      .replace('</head>', () => `<style>${style}</style></head>`)
      .replace(
        '</body>',
        () =>
          `<script type="module">${script.replaceAll('</script', '<\\/script')}</script></body>`,
      )
    mkdirSync(OUT, { recursive: true })
    writeFileSync(`${OUT}chart.html`, html)
    for (const name of Object.keys(bundle)) delete bundle[name]
  },
})

/** Nền kéo thả của sơ đồ tổ chức cho app điện thoại: `pnpm --filter @simple/web build:chart`. */
export default defineConfig({
  plugins: [react(), tailwindcss(), oneFile()],
  publicDir: false,
  resolve: {
    alias: { '@simple/brand/fonts.css': pathOf('../../packages/brand/src/fonts-app.css') },
  },
  build: {
    target: 'es2022',
    assetsInlineLimit: 1_000_000,
    cssCodeSplit: false,
    modulePreload: false,
    emptyOutDir: false,
    rolldownOptions: { input: 'chart-app.html', output: { codeSplitting: false } },
  },
})
