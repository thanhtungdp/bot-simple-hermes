/**
 * Lấy bộ icon Solar vào `src/icons.ts`. Thêm icon thì thêm một dòng vào `NAMES` rồi chạy lại:
 * pnpm --filter @simple/brand solar
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'

const NAMES = {
  chat: 'chat-round-line',
  settings: 'settings',
  palette: 'palette',
  mail: 'letter',
  back: 'alt-arrow-left',
  next: 'alt-arrow-right',
  close: 'close',
  plus: 'add',
  send: 'arrow-up',
  search: 'magnifier',
  check: 'check',
  chevronDown: 'alt-arrow-down',
  chevronUp: 'alt-arrow-up',
  panel: 'panel-right',
  info: 'info-circle',
  barLeft: 'panel-left',
  barTop: 'panel-top',
  stop: 'stop',
  retry: 'restart',
  folder: 'folder',
  file: 'file-text',
  attach: 'paperclip',
  download: 'download-minimalistic',
  zoomOut: 'magnifier-zoom-out',
  zoomIn: 'magnifier-zoom-in',
  expand: 'maximize',
  orgChart: 'structure',
  tidy: 'widget-2',
  minus: 'minus',
  building: 'buildings',
  server: 'server',
  user: 'user-rounded',
  users: 'users-group-rounded',
  shield: 'shield-check',
  reply: 'reply',
  forward: 'forward',
  pencil: 'pen',
  copy: 'copy',
  connect: 'plug',
  signOut: 'logout-2',
  more: 'menu-dots',
  thread: 'chat-square-line',
  topics: 'hashtag',
  lock: 'lock-keyhole',
  trash: 'trash-bin-minimalistic',
  alert: 'danger-triangle',
  bell: 'bell',
  bellOff: 'bell',
  pin: 'pin',
  grip: 'hamburger-menu',
  poll: 'chart',
  camera: 'camera',
  image: 'gallery',
  images: 'gallery-wide',
  link: 'link',
  translate: 'translate',
  text: 'text',
  smile: 'smile-circle',
  mic: 'microphone-3',
  micOff: 'microphone-3-off',
  phone: 'phone-rounded',
  hangUp: 'end-call-rounded',
  screen: 'monitor',
  play: 'play',
  pause: 'pause',
  key: 'key',
  clock: 'clock-circle',
  eye: 'eye',
  eyeOff: 'eye-off',
  table: 'table',
  tune: 'tuning-2',
  filter: 'filter',
  sort: 'sort-vertical',
  undo: 'undo-left',
  history: 'history',
  window: 'window-frame',
  number: 'hashtag',
  money: 'banknote-2',
  tag: 'tag',
  calendar: 'calendar',
  checkbox: 'check-square',
  kanban: 'kanban',
  gallery: 'widget',
  briefcase: 'case',
  leaf: 'leaf',
  megaphone: 'megaphone',
  shop: 'shop',
  tools: 'ruler-pen',
  cart: 'cart-large-2',
  box: 'box',
  truck: 'delivery',
  bill: 'bill-list',
  wallet: 'wallet',
  chart: 'graph-up',
  star: 'star',
  heart: 'heart',
  home: 'home-2',
  garage: 'garage',
  sun: 'sun',
  water: 'waterdrops',
  bag: 'bag-4',
  bread: 'donut',
  chef: 'chef-hat',
  recipe: 'notebook-bookmark',
  scale: 'scale',
  factory: 'settings-minimalistic',
  layers: 'layers',
  checklist: 'clipboard-check',
  hands: 'hand-shake',
  flag: 'flag',
  target: 'target',
  map: 'map-point',
  bolt: 'bolt',
  medal: 'medal-ribbon',
  idCard: 'user-id',
  bulb: 'lightbulb',
  rocket: 'rocket-2',
  health: 'stethoscope',
  gift: 'gift',
  duplicate: 'documents-minimalistic',
  openTab: 'square-arrow-right-up',
  listNumber: 'list-ordered',
  upload: 'upload-minimalistic',
  formula: 'calculator-minimalistic',
  group: 'list-indent-increase',
  gantt: 'chart-gantt',
  mapView: 'streets-map-point',
  locate: 'gps',
  foldAll: 'list-collapse',
  route: 'route',
}
/** Chuông tắt của Solar là chữ z nhỏ, ở cỡ 14 không đọc được, nên gạch chéo như các icon tắt khác. */
const SLASHED = ['bellOff']
/** Luôn tô kín: nút điều khiển và dấu ba chấm, vẽ nét thì khó nhận ra lúc nhỏ. */
const ALWAYS_SOLID = ['stop', 'play', 'pause', 'more', 'hangUp']
/** Có thêm bản tô kín cho mục đang mở. */
const WHEN_ACTIVE = ['chat', 'table', 'folder', 'shield', 'settings', 'orgChart']
/** Thanh tab của iPhone là thanh gốc, chỉ nhận ảnh. */
const IPHONE_TABS = ['chat', 'table', 'folder', 'orgChart', 'settings']

const { icons, aliases = {} } = JSON.parse(
  readFileSync(createRequire(import.meta.url).resolve('@iconify-json/solar/icons.json'), 'utf8'),
)

const attr = (tag, name) => tag.match(new RegExp(`\\s${name}="([^"]*)"`))?.[1]

const round = (cx, cy, rx, ry) =>
  `M${cx - rx} ${cy}a${rx} ${ry} 0 1 0 ${2 * rx} 0a${rx} ${ry} 0 1 0 ${-2 * rx} 0Z`

/** Các hình được nối thành một chuỗi, nên điểm đầu của mỗi hình phải là tọa độ tuyệt đối. */
const NUMBER = '(-?(?:\\d+\\.?\\d*|\\.\\d+))'
const RELATIVE_START = new RegExp(`^m\\s*${NUMBER}[\\s,]*${NUMBER}[\\s,]*(?=(.?))`)
const absolute = (d) =>
  d.replace(RELATIVE_START, (_, x, y, next) => `M${x} ${y}${/[-\d.]/.test(next) ? 'l' : ''}`)

function outline(tag, shape) {
  if (shape === 'path') return absolute(attr(tag, 'd'))
  const at = (name) => Number(attr(tag, name) ?? 0)
  if (shape === 'circle') return round(at('cx'), at('cy'), at('r'), at('r'))
  if (shape === 'ellipse') return round(at('cx'), at('cy'), at('rx'), at('ry'))
  throw new Error(`Chưa đọc được hình ${shape}`)
}

function body(name) {
  const icon = icons[name] ?? icons[aliases[name]?.parent]
  if (!icon) throw new Error(`Solar không có ${name}`)
  return icon.body
}

/** Tách phần vẽ nét và phần tô, mỗi phần gộp thành một chuỗi để máy chỉ vẽ một lần. */
function read(name) {
  const parts = { line: '', fill: '' }
  const group = {}
  for (const [tag, close, shape] of body(name).matchAll(/<(\/?)(\w+)[^>]*>/g)) {
    if (shape === 'g') {
      group.stroke = close ? undefined : attr(tag, 'stroke')
      group.fill = close ? undefined : attr(tag, 'fill')
      continue
    }
    const stroke = attr(tag, 'stroke') ?? group.stroke
    const fill = attr(tag, 'fill') ?? group.fill
    if (stroke && stroke !== 'none') parts.line += outline(tag, shape)
    if (fill && fill !== 'none') parts.fill += outline(tag, shape)
  }
  return Object.fromEntries(Object.entries(parts).filter(([, d]) => d))
}

function shape(key, name) {
  const parts = read(name)
  return SLASHED.includes(key) ? { ...parts, line: `${parts.line}M3 3l18 18` } : parts
}

const table = (entries) =>
  `{\n${entries.map(([key, name]) => `${key}: ${JSON.stringify(shape(key, name))},`).join('\n')}\n}`

const lines = Object.entries(NAMES).map(([key, name]) => [
  key,
  `${name}-${ALWAYS_SOLID.includes(key) ? 'bold' : 'linear'}`,
])
const solids = WHEN_ACTIVE.map((key) => [key, `${NAMES[key]}-bold`])

writeFileSync(
  new URL('../src/icons.ts', import.meta.url),
  `/**
 * Bộ icon Solar của 480 Design, giấy phép CC BY 4.0, khung 24 × 24.
 * File do máy sinh ra, đừng sửa tay: xem \`scripts/make-solar.mjs\`.
 */
export interface IconShape {
  /** Phần vẽ bằng nét. */
  line?: string
  /** Phần tô kín. */
  fill?: string
}

const LINES = ${table(lines)} satisfies Record<string, IconShape>

export type IconName = keyof typeof LINES

/** Bản tô kín, dùng cho mục đang mở. */
const SOLIDS: Partial<Record<IconName, IconShape>> = ${table(solids)}

export const iconShape = (name: IconName, solid = false): IconShape =>
  (solid && SOLIDS[name]) || LINES[name]

/** Nét gốc dày 1,5. Icon nhỏ mà giữ nguyên thì nét quá mờ, nên dày lên một chút. */
export const iconStroke = (size: number) => (size <= 14 ? 2.1 : size <= 16 ? 1.8 : 1.5)
`,
)

const TABS = fileURLToPath(new URL('../../../apps/mobile/assets/tabs/', import.meta.url))
mkdirSync(TABS, { recursive: true })
for (const key of IPHONE_TABS)
  for (const style of ['linear', 'bold'])
    for (const scale of [1, 2, 3])
      await sharp(
        Buffer.from(
          `<svg xmlns="http://www.w3.org/2000/svg" width="26" height="26" viewBox="0 0 24 24">${body(`${NAMES[key]}-${style}`)}</svg>`,
        ),
        { density: 72 * scale },
      )
        .png({ compressionLevel: 9 })
        .toFile(
          `${TABS}${key}${style === 'bold' ? '-on' : ''}${scale === 1 ? '' : `@${scale}x`}.png`,
        )
