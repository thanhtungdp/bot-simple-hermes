import { formatLocation, locationInLink, shortMapLink } from '@simple/contracts'
import { z } from 'zod'
import { defineOperation } from '../../../kernel/operation'

const TIMEOUT_MS = 6_000
const MAX_HOPS = 6
const MAX_PAGE = 600_000

/** Chỉ đi tới các máy của Google, để không ai mượn máy chủ này gọi vào mạng nội bộ. */
const isGoogle = ({ protocol, hostname, port }: URL) =>
  protocol === 'https:' &&
  !port &&
  (/^(maps\.app\.)?goo\.gl$/.test(hostname) ||
    /^(g\.co|share\.google)$/.test(hostname) ||
    /^((www|maps|consent)\.)?google\.(com|[a-z]{2}|(com|co)\.[a-z]{2})$/.test(hostname))

async function readSome(response: Response) {
  const reader = response.body?.getReader()
  if (!reader) return ''
  const decoder = new TextDecoder()
  let text = ''
  while (text.length < MAX_PAGE) {
    const { done, value } = await reader.read()
    if (done) break
    text += decoder.decode(value, { stream: true })
  }
  await reader.cancel().catch(() => {})
  return text
}

/** Tọa độ trong trang, khi link chỉ có tên địa điểm. Ảnh xem trước của trang có tâm là địa điểm đó. */
function locationInPage(page: string) {
  const text = page.replaceAll('\\u003d', '=').replaceAll('&amp;', '&')
  const center = /(?:center|markers)=(-?\d+\.\d+)(?:%2C|,)(-?\d+\.\d+)/i.exec(text)
  return center ? locationInLink(`https://maps.google.com/?q=${center[1]},${center[2]}`) : null
}

/** Mở link rút gọn từng bước, tới khi thấy tọa độ. */
export async function followMapLink(link: string, load: typeof fetch = fetch) {
  let at = new URL(link)
  const signal = AbortSignal.timeout(TIMEOUT_MS)
  for (let hop = 0; hop < MAX_HOPS; hop += 1) {
    const found = locationInLink(at.href)
    if (found) return found
    if (!isGoogle(at)) return null
    // Trang xin phép cookie ở châu Âu giữ link thật trong `continue`.
    const next = at.hostname.startsWith('consent.') && at.searchParams.get('continue')
    if (next) {
      at = new URL(next)
      continue
    }
    const response = await load(at, { redirect: 'manual', signal })
    const location = response.headers.get('location')
    if (location) {
      await response.body?.cancel().catch(() => {})
      at = new URL(location, at)
      continue
    }
    return response.ok ? locationInPage(await readSome(response)) : null
  }
  return null
}

export const resolveMapLink = defineOperation({
  name: 'places.resolve',
  summary: 'Mở link Google Maps rút gọn để lấy tọa độ, dùng cho cột vị trí',
  kind: 'query',
  input: z.object({ link: z.string().max(2_000) }),
  output: z.object({
    location: z.string().nullable().describe('`vĩ độ, kinh độ`. Trống khi không tìm được'),
  }),
  permission: 'data.read',
  http: { method: 'POST', path: '/v1/places/resolve' },
  mcp: { expose: true },
  handler: async (_, { link }) => {
    const short = shortMapLink(link)
    const found = short ? await followMapLink(short).catch(() => null) : locationInLink(link)
    return { location: found && formatLocation(found) }
  },
})
