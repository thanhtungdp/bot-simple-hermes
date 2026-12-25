/** Người dùng gõ sao cũng được: có hay không có https, có dấu cách, có đường dẫn phía sau. */
export function originOf(typed: string): string | null {
  const text = typed.trim()
  if (!text) return null
  try {
    const url = new URL(/^https?:\/\//i.test(text) ? text : `https://${text}`)
    return url.hostname.includes('.') || url.hostname === 'localhost'
      ? `${url.protocol}//${url.host}`
      : null
  } catch {
    return null
  }
}
