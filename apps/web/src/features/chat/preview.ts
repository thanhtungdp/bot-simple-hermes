const MAX = 160

/** Một dòng xem trước ở danh sách: bỏ ký hiệu Markdown, giữ lại chữ. */
export const previewOf = (text: string): string =>
  text
    .slice(0, MAX * 2)
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/^\s*(#{1,6}|>|[-*+]|```\w*)\s*/gm, '')
    .replace(/\*\*|__|`/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, MAX)
