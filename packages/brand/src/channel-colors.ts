/** Nền icon nhóm. Đủ đậm để biểu tượng và chữ trắng nằm trên vẫn rõ. */
export const CHANNEL_INK = '#FFFFFF'

export const CHANNEL_SOLIDS = {
  green: '#0B7A5B',
  blue: '#1F6FD6',
  purple: '#7A4FD0',
  pink: '#C73A78',
  red: '#C93A34',
  orange: '#B85A0B',
  teal: '#0E7C8B',
  slate: '#55606F',
} as const

export const CHANNEL_GRADIENTS = {
  sea: 'linear-gradient(135deg, #0C837F, #2459C9)',
  sunset: 'linear-gradient(135deg, #C9570C, #C2286F)',
  grape: 'linear-gradient(135deg, #8A3FC7, #3D55D1)',
  forest: 'linear-gradient(135deg, #4F8216, #0A7469)',
  berry: 'linear-gradient(135deg, #D03A5C, #7B35B8)',
  ember: 'linear-gradient(135deg, #A86400, #C02F2F)',
  night: 'linear-gradient(135deg, #46518F, #1C2438)',
  sky: 'linear-gradient(135deg, #0B82B8, #6A4FD8)',
} as const

/** Nền theo tên. Tên lạ, do bản mới hơn tạo ra, thì dùng màu xám. */
export const channelBackground = (color: string): string =>
  ({ ...CHANNEL_SOLIDS, ...CHANNEL_GRADIENTS })[color] ?? CHANNEL_SOLIDS.slate
