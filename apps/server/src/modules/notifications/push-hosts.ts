/**
 * Dịch vụ thông báo của các trình duyệt. Địa chỉ nhận do trình duyệt gửi lên, nên chỉ chấp nhận
 * những nơi này để không ai mượn máy chủ gọi tới địa chỉ khác.
 */
const HOSTS = [
  /^fcm\.googleapis\.com$/,
  /^(.+\.)?push\.services\.mozilla\.com$/,
  /^(.+\.)?push\.apple\.com$/,
  /^(.+\.)?notify\.windows\.com$/,
]

export function isPushEndpoint(value: string): boolean {
  if (!URL.canParse(value)) return false
  const { protocol, hostname, port, username, password } = new URL(value)
  const plain = !port && !username && !password
  return protocol === 'https:' && plain && HOSTS.some((host) => host.test(hostname))
}
