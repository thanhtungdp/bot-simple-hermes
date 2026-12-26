/**
 * Bot gửi file bằng thẻ `MEDIA:/đường/dẫn` trong câu trả lời, giống khi nói chuyện qua Hermes Desktop.
 * Đường dẫn có thể có dấu cách nên được đọc tới phần đuôi file đầu tiên.
 */
const TAG = new RegExp(
  [
    '[`"*_]{0,3}MEDIA:[ \\t]*(?:',
    '`([^`\\n]+)`',
    '|"([^"\\n]+)"',
    '|((?:~/|/|[A-Za-z]:[\\\\/])[^\\n`"]*?\\.[A-Za-z0-9]{1,8}?)(?=[\\s`"\'*_,;:)\\]}]|\\.(?:\\s|$)|MEDIA:|$)',
    '|([^\\s`"]+)',
    ')[`"*_]{0,3}',
  ].join(''),
  'g',
)
const MARKER = 'MEDIA:'

/**
 * Hermes bản mới dặn bot chỉ cần nhắc tới đường dẫn, vì Slack hay Telegram tự quét chữ để lấy file.
 * Simple không quét, để file bot chỉ nhắc tên không lọt vào nhóm, nên phải dặn bot dùng thẻ.
 */
export const SEND_FILES_NOTE =
  '[To send a file in this chat, write MEDIA:/absolute/path on its own line, one line per file, outside code blocks. A path without MEDIA: is not delivered. Send only files the user asked for.]'

export function extractMedia(text: string): { text: string; files: string[] } {
  const files = new Set<string>()
  const rest = text.replace(TAG, (_whole, ...paths: (string | undefined)[]) => {
    const path = paths.slice(0, 4).find((item) => typeof item === 'string')
    if (path) files.add(path.trim())
    return ''
  })
  if (files.size === 0) return { text, files: [] }
  return {
    text: rest
      .replace(/[ \t]+\n/g, '\n')
      .replace(/\n{3,}/g, '\n\n')
      .trim(),
    files: [...files],
  }
}

/** Che thẻ `MEDIA:` khỏi phần chữ đang hiện dần, kể cả khi thẻ bị cắt làm nhiều đoạn. */
export function createMediaFilter() {
  let held = ''
  let hiding = false
  return (delta: string): string => {
    held += delta
    let shown = ''
    for (;;) {
      if (hiding) {
        const end = held.indexOf('\n')
        if (end < 0) {
          held = ''
          return shown
        }
        held = held.slice(end)
        hiding = false
      }
      const start = held.indexOf(MARKER)
      if (start < 0) break
      shown += held.slice(0, start)
      held = held.slice(start + MARKER.length)
      hiding = true
    }
    let keep = Math.min(MARKER.length - 1, held.length)
    while (keep > 0 && !MARKER.startsWith(held.slice(-keep))) keep -= 1
    shown += held.slice(0, held.length - keep)
    held = held.slice(held.length - keep)
    return shown
  }
}
