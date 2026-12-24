const WINDOW_MS = 15 * 60_000
const MAX_PER_WINDOW = 5
const MAX_TRACKED = 10_000

/**
 * Mỗi địa chỉ chỉ nhận vài thư trong một lúc, dù yêu cầu tới từ nhiều máy. Vừa chống làm phiền, vừa
 * làm cho việc đoán mã đăng nhập không có cửa. Email lạ cũng bị đếm để hai trường hợp giống nhau.
 */
export function createEmailQuota(now = Date.now) {
  const sent = new Map<string, number[]>()
  return (email: string): boolean => {
    const since = now() - WINDOW_MS
    const recent = (sent.get(email) ?? []).filter((time) => time > since)
    if (recent.length >= MAX_PER_WINDOW) return false
    if (sent.size >= MAX_TRACKED) {
      for (const [key, times] of sent) if ((times.at(-1) ?? 0) <= since) sent.delete(key)
    }
    sent.set(email, [...recent, now()])
    return true
  }
}
