import type { FileColor } from './file-colors'

/** Hình trang giấy gập góc, khung 36 × 42. */
export const FILE_PAGE = 'M6 0h17l11 11v27a4 4 0 0 1-4 4H6a4 4 0 0 1-4-4V4a4 4 0 0 1 4-4Z'
export const FILE_FOLD = 'M23 0l11 11h-8a3 3 0 0 1-3-3Z'

/** Loại hay gặp thì vẽ hình hoặc một chữ cái, còn lại ghi phần mở rộng. */
const LETTERS: Partial<Record<FileColor, string>> = { word: 'W', sheet: 'X', slides: 'P' }
export const FILE_GLYPHS: Partial<Record<FileColor, string>> = {
  image: 'M9 32l6-8 4 5 3-3 5 6ZM23 19.500a2 2 0 1 0 0 4 2 2 0 0 0 0-4Z',
  video: 'M14 19v12l10-6Z',
  audio: 'M15 31V20l9-2v11M15 31a2 2 0 1 1-4 0 2 2 0 0 1 4 0ZM24 29a2 2 0 1 1-4 0 2 2 0 0 1 4 0Z',
  archive: 'M18 15v2M18 20v2M16 25h4v6h-4Z',
}
const MAX_LABEL = 4

/** Chữ nằm trên hình file. */
export const fileLabel = (group: FileColor, extension: string) =>
  LETTERS[group] ?? extension.slice(0, MAX_LABEL).toUpperCase()
