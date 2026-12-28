import { defineConfig } from 'tsup'

/** Một file duy nhất, tải về là chạy, không cần cài thêm gói nào trên máy của người dùng. */
export default defineConfig({
  entry: { connector: 'src/main.ts' },
  format: 'cjs',
  target: 'node22',
  noExternal: [/.*/],
  external: ['bufferutil', 'utf-8-validate'],
  clean: true,
})
