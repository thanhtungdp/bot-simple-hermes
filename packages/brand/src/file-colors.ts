/** Màu hình file theo loại, gần với màu mà các phần mềm quen thuộc đang dùng. */
export const FILE_COLORS = {
  pdf: '#D32F2F',
  word: '#1F5FC4',
  sheet: '#1B7A43',
  slides: '#C4470F',
  text: '#5B6472',
  code: '#3F4A5A',
  archive: '#8A5A00',
  audio: '#B4236E',
  video: '#6B3FC9',
  image: '#0E7490',
  design: '#9A2FA8',
  other: '#6B7280',
} as const

export type FileColor = keyof typeof FILE_COLORS
