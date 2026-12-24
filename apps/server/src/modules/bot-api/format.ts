/** Tin của bot hiện theo Markdown, nên chữ gửi vào phải đổi về đúng dạng đó. */

const ENTITIES: Record<string, string> = { lt: '<', gt: '>', amp: '&', quot: '"', '#39': "'" }
const MARKS: Record<string, string> = {
  b: '**',
  strong: '**',
  i: '_',
  em: '_',
  s: '~~',
  strike: '~~',
  del: '~~',
}

const decode = (text: string) =>
  text.replace(/&(lt|gt|amp|quot|#39);/g, (_, name: string) => ENTITIES[name] ?? '')

/** Chỉ thêm dấu gạch chéo ở nơi Markdown thật sự hiểu khác, để tìm kiếm vẫn ra. */
export const escapeMarkdown = (text: string) =>
  text
    .replace(/[\\`*~<[\]|]/g, '\\$&')
    .replace(/(?<![\p{L}\p{N}])_|_(?![\p{L}\p{N}])/gu, '\\_')
    .replace(/^(\s*)([-+#](?=\s)|[>#]|([-=])(?=\3+\s*$))/gm, '$1\\$2')
    .replace(/^(\s*\d+)([.)])(?=\s)/gm, '$1\\$2')

/** Markdown gộp các dòng liền nhau thành một, còn tin nhắn thì phải giữ nguyên chỗ xuống dòng. */
const keepLines = (text: string) =>
  text
    .split(/(```[\s\S]*?```)/)
    .map((part, index) => (index % 2 ? part : part.replace(/(?<=\S)\n(?=\S)/g, '  \n')))
    .join('')

function fromHtml(html: string): string {
  let out = ''
  let link = ''
  let code = false
  let block = false
  for (const part of html.split(/(<\/?[a-z][^>]*>)/i)) {
    const [, slash, name = '', rest = ''] = /^<(\/?)([a-z-]+)([^>]*)>$/i.exec(part) ?? []
    const tag = name.toLowerCase()
    if (!tag) out += code ? decode(part) : escapeMarkdown(decode(part))
    else if (tag === 'pre') {
      block = !slash
      code = block
      out += '\n```\n'
    } else if (tag === 'code') {
      if (block) continue
      code = !slash
      out += '`'
    } else if (tag === 'a') {
      if (!slash) link = decode(/href\s*=\s*["']([^"']*)["']/i.exec(rest)?.[1] ?? '')
      out += slash ? `](<${link}>)` : '['
    } else out += MARKS[tag] ?? ''
  }
  return out
}

/** Telegram viết đậm bằng một dấu sao, Markdown chuẩn cần hai. */
const fromTelegramMarkdown = (text: string) =>
  text.replace(/(?<![\\*])\*(?![\s*])([^*\n]+?)(?<![\\\s])\*(?!\*)/g, '**$1**')

export function toMarkdown(text: string, parseMode: string | undefined): string {
  const mode = parseMode?.toLowerCase()
  if (mode === 'html') return keepLines(fromHtml(text)).trim()
  if (mode?.startsWith('markdown')) return keepLines(fromTelegramMarkdown(text)).trim()
  return keepLines(escapeMarkdown(text)).trim()
}
