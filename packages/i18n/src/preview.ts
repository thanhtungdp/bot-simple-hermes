import type { Translate } from './index'

const MAX = 160

/** Một dòng xem trước cho danh sách và thông báo: bỏ ký hiệu Markdown, giữ lại chữ. */
const plain = (text: string): string =>
  text
    .slice(0, MAX * 2)
    .replace(/^\s*\|[\s:|-]+$/gm, '')
    .replace(/^\s*\|(.*)\|\s*$/gm, (_, cells: string) => cells.replaceAll('|', ' · '))
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/^\s*(#{1,6}|>|[-*+]|```\w*)\s*/gm, '')
    .replace(/\*\*|__|`/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, MAX)

/** Tin chỉ có file thì hiện tên file. */
export function previewOf(
  { text, files }: { text: string; files: readonly { name: string }[] },
  t: Translate,
): string {
  if (text) return plain(text)
  return files.length === 1 ? (files[0]?.name ?? '') : t('files.count', { count: files.length })
}
