/**
 * Vẽ biểu tượng app từ logo. Chạy lại khi đổi logo: pnpm --filter @simple/brand icons
 * iPhone và thông báo trên Android chỉ nhận PNG, không nhận SVG.
 */
import { writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'
import { LOGO, LOGO_COLORS } from '../src/logo.ts'

const PUBLIC = fileURLToPath(new URL('../../../apps/web/public/', import.meta.url))
const { paper, ink } = LOGO_COLORS

const face = (color) =>
  `<path d="${LOGO.face}" fill="none" stroke="${color}" stroke-width="3.5" stroke-linecap="round"/>`
const logo = `<path d="${LOGO.bubble}" fill="${ink}"/>${face(paper)}`

/** `margin` là khoảng trống quanh logo, tính theo đơn vị của khung 44 × 44. */
const svg = (content, { margin = 0, background = '' } = {}) => {
  const size = 44 + margin * 2
  const back = background
    ? `<rect x="${-margin}" y="${-margin}" width="${size}" height="${size}" fill="${background}"/>`
    : ''
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${-margin} ${-margin} ${size} ${size}">${back}${content}</svg>`
}

const png = (name, size, source) =>
  sharp(Buffer.from(source), { density: 1200 })
    .resize(size, size)
    .png()
    .toFile(`${PUBLIC}icons/${name}.png`)

writeFileSync(`${PUBLIC}icon.svg`, svg(`<title>Simple</title>${logo}`))
await png('192', 192, svg(logo))
await png('512', 512, svg(logo))
// Hệ điều hành tự bo góc hai biểu tượng này nên nền phải kín.
const solid = svg(`<path d="${LOGO.bubble}" fill="${paper}"/>${face(ink)}`, {
  margin: 14,
  background: ink,
})
await png('maskable', 512, solid)
await png('apple-touch', 180, solid)
// Android chỉ dùng phần trong suốt của biểu tượng nhỏ trên thanh trạng thái.
const cut = `<mask id="m"><path d="${LOGO.bubble}" fill="white"/>${face('black')}</mask>`
await png('badge', 96, svg(`${cut}<path d="${LOGO.bubble}" fill="white" mask="url(#m)"/>`))
