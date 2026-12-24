/** Mã phím của X11. */
export const KEYS = {
  Backspace: 0xff08,
  Tab: 0xff09,
  Enter: 0xff0d,
  Escape: 0xff1b,
  Left: 0xff51,
  Up: 0xff52,
  Right: 0xff53,
  Down: 0xff54,
} as const
export type KeyName = keyof typeof KEYS

const UNICODE = 0x1000000

/** Đổi chữ thành phím. Gõ sẵn cả câu rồi gửi nên bộ gõ tiếng Việt và bàn phím điện thoại đều dùng được. */
export const keysOf = (text: string): number[] =>
  Array.from(text.normalize('NFC'), (letter) => {
    if (letter === '\n') return KEYS.Enter
    if (letter === '\t') return KEYS.Tab
    const code = letter.codePointAt(0) ?? 0
    return code < 0x100 ? code : UNICODE + code
  })
