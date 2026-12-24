import { lookup as dnsLookup, type LookupAddress } from 'node:dns'
import { BlockList, isIP, type LookupFunction } from 'node:net'

export class BlockedAddressError extends Error {
  constructor() {
    super('Địa chỉ thuộc mạng nội bộ nên bị chặn')
    this.name = 'BlockedAddressError'
  }
}

const blockedV4 = new BlockList()
for (const [net, prefix] of [
  ['0.0.0.0', 8],
  ['10.0.0.0', 8],
  ['100.64.0.0', 10],
  ['127.0.0.0', 8],
  ['169.254.0.0', 16],
  ['172.16.0.0', 12],
  ['192.0.0.0', 24],
  ['192.0.2.0', 24],
  ['192.88.99.0', 24],
  ['192.168.0.0', 16],
  ['198.18.0.0', 15],
  ['198.51.100.0', 24],
  ['203.0.113.0', 24],
  ['224.0.0.0', 3],
] as const) {
  blockedV4.addSubnet(net, prefix, 'ipv4')
}

const publicV6 = new BlockList()
publicV6.addSubnet('2000::', 3, 'ipv6')

/** Các dải IPv6 nằm trong vùng công khai nhưng có thể dẫn về địa chỉ IPv4 bên trong. */
const blockedV6 = new BlockList()
blockedV6.addSubnet('2001::', 23, 'ipv6')
blockedV6.addSubnet('2001:db8::', 32, 'ipv6')
blockedV6.addSubnet('2002::', 16, 'ipv6')
blockedV6.addSubnet('3fff::', 20, 'ipv6')

export function isPublicAddress(address: string): boolean {
  const family = isIP(address)
  if (family === 4) return !blockedV4.check(address, 'ipv4')
  if (family === 6) return publicV6.check(address, 'ipv6') && !blockedV6.check(address, 'ipv6')
  return false
}

const hostOf = (url: URL) => url.hostname.replace(/^\[|\]$/g, '').toLowerCase()

export function isAllowlisted(url: URL, allowlist: readonly string[]): boolean {
  const port = url.port || (url.protocol === 'https:' ? '443' : '80')
  return allowlist.includes(`${hostOf(url)}:${port}`)
}

/** Địa chỉ viết thẳng bằng số không đi qua DNS nên phải kiểm tra riêng ở đây. */
export function assertPublicHost(url: URL): void {
  const host = hostOf(url)
  if (isIP(host) && !isPublicAddress(host)) throw new BlockedAddressError()
}

/** Kiểm tra ngay lúc nối, nên tên miền đổi địa chỉ giữa chừng cũng không vượt qua được. */
export const publicOnlyLookup: LookupFunction = (hostname, options, callback) => {
  dnsLookup(hostname, { ...options, all: true }, (error, addresses) => {
    if (error) return callback(error, '', 0)
    const list = addresses as LookupAddress[]
    const [first] = list
    if (!first || list.some((entry) => !isPublicAddress(entry.address))) {
      return callback(new BlockedAddressError(), '', 0)
    }
    if (options.all) return callback(null, list as never)
    callback(null, first.address, first.family)
  })
}
