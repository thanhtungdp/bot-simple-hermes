import type { Message } from '@simple/contracts'
import type { Translate } from '@simple/i18n'

const MAX = 160

/** Một dòng xem trước ở danh sách: bỏ ký hiệu Markdown, giữ lại chữ. */
const plain = (text: string): string =>
  text
    .slice(0, MAX * 2)
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/^\s*(#{1,6}|>|[-*+]|```\w*)\s*/gm, '')
    .replace(/\*\*|__|`/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, MAX)

/** Tin chỉ có file thì hiện tên file. */
export function previewOf({ text, files }: Pick<Message, 'text' | 'files'>, t: Translate): string {
  if (text) return plain(text)
  return files.length === 1 ? (files[0]?.name ?? '') : t('files.count', { count: files.length })
}
