import type { FileColor } from '@simple/brand'
import { fileGroupOf, extensionOf as rawExtension } from '@simple/contracts/file-groups'

export type FileKind = 'image' | 'pdf' | 'sheet' | 'markdown' | 'text' | 'audio' | 'video' | 'other'

const BY_EXTENSION: [FileKind, RegExp][] = [
  ['image', /\.(png|jpe?g|gif|webp|avif|bmp)$/i],
  ['pdf', /\.pdf$/i],
  ['sheet', /\.(xlsx|csv|tsv)$/i],
  ['markdown', /\.(md|markdown)$/i],
  [
    'text',
    /\.(txt|log|json|ya?ml|toml|ini|xml|html?|css|sql|sh|py|js|ts|jsx|tsx|go|rs|java|php|rb|c|h|cpp|svg|srt|vtt)$/i,
  ],
  ['audio', /\.(mp3|m4a|wav|ogg|oga|opus|flac|aac)$/i],
  ['video', /\.(mp4|m4v|webm|mov)$/i],
]

const SHOWN_IMAGE = /^image\/(png|jpeg|gif|webp|avif|bmp)$/

/** Loại quyết định cách xem. Tên file đáng tin hơn vì nhiều nơi gửi loại chung chung. */
export function kindOf({ name, mime }: { name: string; mime: string }): FileKind {
  const known = BY_EXTENSION.find(([, pattern]) => pattern.test(name))?.[0]
  if (SHOWN_IMAGE.test(mime)) return 'image'
  if (known) {
    // Trình duyệt chỉ hiện ảnh và phát nhạc, phim khi máy chủ gửi đúng loại.
    const strict = known === 'image' || known === 'audio' || known === 'video'
    if (!strict || mime.startsWith(`${known}/`)) return known
  }
  if (mime === 'application/pdf') return 'pdf'
  if (mime === 'text/csv') return 'sheet'
  if (mime.startsWith('text/') || mime === 'application/json') return 'text'
  if (mime.startsWith('audio/')) return 'audio'
  if (mime.startsWith('video/')) return 'video'
  return 'other'
}

export const extensionOf = (name: string) => {
  const at = name.lastIndexOf('.')
  return at > 0 ? name.slice(at + 1, at + 6).toUpperCase() : ''
}

export const contentUrl = (id: string, query = '') => `/v1/files/${id}/content${query}`

const COLOR_OF: Record<FileKind, FileColor> = {
  image: 'image',
  pdf: 'pdf',
  sheet: 'sheet',
  markdown: 'text',
  text: 'text',
  audio: 'audio',
  video: 'video',
  other: 'other',
}

/** Hình đại diện của file. Tên không có phần mở rộng thì đoán theo loại máy chủ báo. */
export function lookOf(file: { name: string; mime: string }) {
  const group: FileColor = fileGroupOf(file.name) ?? COLOR_OF[kindOf(file)]
  return { group, extension: rawExtension(file.name) || (group === 'other' ? '' : group) }
}
