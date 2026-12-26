/**
 * Vẽ hình nền của khung chat thành ảnh cho app. Chạy lại khi đổi nét vẽ:
 * pnpm --filter @simple/brand patterns
 */
import { mkdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'
import { PATTERNS, patternTile } from '../src/patterns.ts'

const OUT = fileURLToPath(new URL('../../../apps/mobile/assets/patterns/', import.meta.url))
mkdirSync(OUT, { recursive: true })

for (const pattern of PATTERNS)
  for (const scale of [1, 2, 3])
    await sharp(Buffer.from(patternTile(pattern)), { density: 72 * scale })
      .png({ compressionLevel: 9 })
      .toFile(`${OUT}${pattern}${scale === 1 ? '' : `@${scale}x`}.png`)
