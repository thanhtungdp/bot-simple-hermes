import { defineConfig } from 'tsup'

export default defineConfig({
  entry: ['src/api.ts', 'src/worker.ts', 'src/cli.ts'],
  format: 'esm',
  target: 'node22',
  sourcemap: true,
  clean: true,
  noExternal: [/^@simple\//],
})
