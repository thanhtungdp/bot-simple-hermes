import type { Translate } from './index'

const MAX = 160

/** Một dòng xem trước cho danh sách và thông báo: bỏ ký hiệu Markdown, giữ lại chữ. */
const plain = (text: string): string =>
  text
    .slice(0, MAX * 2)
    .replace(/^\s*\|[\s:|-]+$/gm, '')
    .replace(/^\s*\|(.*)\|\s*$/gm, (_, cells: string) => cells.replaceAll('|', ' · '))
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/^\s*(#{1,6}\s|>|[-*+]\s|```\w*)\s*/gm, '')
    .replace(/\*\*|__|`/g, '')
    .replace(/\\([\\`*~<[\]|_+#>=.)-])/g, '$1')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, MAX)

/** Chữ để người dùng kéo chọn: bỏ ký hiệu Markdown, giữ nguyên xuống dòng, gạch đầu dòng và link. */
export const plainText = (text: string): string =>
  text
    .replace(/!?\[([^\]]*)\]\(([^)\s]*)[^)]*\)/g, (_, label: string, url: string) =>
      label && label !== url ? `${label} (${url})` : url,
    )
    .replace(/^\s*(#{1,6}\s+|```\w*$)/gm, '')
    .replace(/\*\*|`/g, '')
    .replace(/\\([\\`*~<[\]|_+#>=.)-])/g, '$1')
    .trim()

/** Tin chỉ có file thì hiện tên file, tin thoại thì nói rõ là tin thoại. */
export function previewOf(
  { text, files }: { text: string; files: readonly { name: string; duration?: number | null }[] },
  t: Translate,
): string {
  if (text) return plain(text)
  if (files.length === 1 && files[0]?.duration) return `🎤 ${t('voice.title')}`
  return files.length === 1 ? (files[0]?.name ?? '') : t('files.count', { count: files.length })
}
