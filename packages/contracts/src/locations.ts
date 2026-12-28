/** Đọc và viết vị trí trên bản đồ. Lưu dạng chữ `vĩ độ, kinh độ`, đúng thứ tự Google Maps hay dùng. */

/** Sáu số lẻ là khoảng 11 cm. */
const DECIMALS = 6

export interface Location {
  lat: number
  lng: number
}

const rounded = (value: number) => Number(value.toFixed(DECIMALS))

export const formatLocation = ({ lat, lng }: Location) => `${rounded(lat)}, ${rounded(lng)}`

/** Đọc lại giá trị đã lưu. */
export function locationOf(value: unknown): Location | null {
  if (typeof value !== 'string') return null
  const [lat, lng, more] = value.split(',').map(Number)
  if (lat === undefined || lng === undefined || more !== undefined) return null
  return checked(lat, lng)
}

const checked = (lat: number, lng: number): Location | null =>
  Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180
    ? { lat: rounded(lat), lng: rounded(lng) }
    : null

const NUMBER = '([+-]?\\d{1,3}(?:\\.\\d+)?)'
const PAIR = new RegExp(`^${NUMBER}\\s*[,; ]\\s*${NUMBER}$`)
/** `10,7769; 106,7009`: máy dùng dấu phẩy cho số lẻ. */
const COMMAS = /^([+-]?\d{1,3},\d+)\s*[;, ]\s*([+-]?\d{1,3},\d+)$/

const pairOf = (text: string): Location | null => {
  const [, lat, lng] = PAIR.exec(text.trim().replace(/^\((.*)\)$/, '$1')) ?? []
  return lat && lng ? checked(Number(lat), Number(lng)) : null
}

/** `10°46'36.8"N 106°42'03.2"E`, `10.7769° N, 106.7009° E`. */
function degreesOf(text: string): Location | null {
  const parts = [
    ...text.matchAll(
      /(\d{1,3}(?:[.,]\d+)?)\s*°?\s*(?:(\d{1,2}(?:[.,]\d+)?)\s*['′’]\s*)?(?:(\d{1,2}(?:[.,]\d+)?)\s*["″”]\s*)?([NSEW])/gi,
    ),
  ]
  if (parts.length !== 2) return null
  const read = (part: RegExpMatchArray) => {
    const [degrees = 0, minutes = 0, seconds = 0] = [part[1], part[2], part[3]].map((item) =>
      Number((item ?? '0').replace(',', '.')),
    )
    const value = degrees + minutes / 60 + seconds / 3600
    return /[SW]/i.test(part[4] ?? '') ? -value : value
  }
  const lat = parts.find((part) => /[NS]/i.test(part[4] ?? ''))
  const lng = parts.find((part) => /[EW]/i.test(part[4] ?? ''))
  return lat && lng ? checked(read(lat), read(lng)) : null
}

const decoded = (text: string) => {
  try {
    return decodeURIComponent(text.replaceAll('+', ' '))
  } catch {
    return text
  }
}

/** Các chỗ trong link chứa đúng tọa độ của địa điểm, chỗ chính xác nhất đứng trước. */
const PARAMS = ['query', 'q', 'll', 'destination', 'daddr', 'center', 'sll', 'cp']

/** Đọc bằng tay vì `URL` trong app điện thoại không đủ hàm như ở trình duyệt. */
const paramOf = (link: string, name: string) =>
  decoded(new RegExp(`[?&]${name}=([^&#]*)`).exec(link)?.[1] ?? '').trim()

/** Tọa độ nằm sẵn trong link Google Maps, Apple Maps hoặc OpenStreetMap. */
export function locationInLink(link: string): Location | null {
  if (!/^(https?|geo):/i.test(link)) return null
  const text = decoded(link)
  if (/^geo:/i.test(text)) return pairOf(text.slice(4).split(/[?;]/)[0] ?? '')
  // Ghim của địa điểm. Link chỉ đường có nhiều ghim thì lấy điểm đến, nằm sau cùng.
  const pin = [...text.matchAll(/!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/g)].at(-1)
  if (pin) return checked(Number(pin[1]), Number(pin[2]))
  // Link nhúng viết kinh độ trước.
  const embedded = /!2d(-?\d+(?:\.\d+)?)!3d(-?\d+(?:\.\d+)?)/.exec(text)
  if (embedded) return checked(Number(embedded[2]), Number(embedded[1]))
  const own = pairOf(`${paramOf(link, 'mlat')},${paramOf(link, 'mlon')}`)
  if (own) return own
  for (const name of PARAMS) {
    const found = pairOf(paramOf(link, name).replace(/^loc:/, ''))
    if (found) return found
  }
  for (const part of decoded(link.split(/[?#]/)[0] ?? '').split('/')) {
    const found = pairOf(part) ?? (/[NSEW]/.test(part) ? degreesOf(part) : null)
    if (found) return found
  }
  // Chỉ là tâm của khung bản đồ, nhưng còn hơn không có gì.
  const middle = /@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/.exec(text)
  if (middle) return checked(Number(middle[1]), Number(middle[2]))
  const [, lat, lng] = /#map=[\d.]+\/(-?[\d.]+)\/(-?[\d.]+)/.exec(link) ?? []
  return lat && lng ? checked(Number(lat), Number(lng)) : null
}

/** Hiểu tọa độ gõ tay, tọa độ chép từ bản đồ và link bản đồ. Không đọc được thì `null`. */
export function parseLocation(text: string): Location | null {
  const trimmed = text.trim()
  const link = /(?:https?|geo):\S+/i.exec(trimmed)?.[0]
  if (link) return locationInLink(link)
  const [, lat, lng] = COMMAS.exec(trimmed) ?? []
  if (lat && lng) return checked(Number(lat.replace(',', '.')), Number(lng.replace(',', '.')))
  return pairOf(trimmed) ?? degreesOf(trimmed)
}

/** Link rút gọn không chứa tọa độ, phải mở ra mới biết. */
export const shortMapLink = (text: string): string | undefined =>
  /https:\/\/(?:maps\.app\.goo\.gl|goo\.gl\/maps|g\.co\/kgs|share\.google)\/[\w\-./?=&%]+/i.exec(
    text,
  )?.[0]

/** Mở đúng chỗ này trong Google Maps. */
export const mapLink = ({ lat, lng }: Location) =>
  `https://www.google.com/maps/search/?api=1&query=${rounded(lat)}%2C${rounded(lng)}`

/** Chỉ đường tới chỗ này trong Google Maps. */
export const directionsLink = ({ lat, lng }: Location) =>
  `https://www.google.com/maps/dir/?api=1&destination=${rounded(lat)}%2C${rounded(lng)}`

/**
 * Khung nhỏ nhất ôm hết các điểm. Các điểm nằm hai bên đường đổi ngày thì khung vắt qua đường đó và
 * `east` lớn hơn 180, để bản đồ không phải thu nhỏ cả thế giới.
 */
export function boxAround(places: readonly Location[]) {
  if (places.length === 0) return null
  const box = { south: 90, west: 180, north: -90, east: -180 }
  let [west, east] = [360, 0]
  for (const { lat, lng } of places) {
    box.south = Math.min(box.south, lat)
    box.north = Math.max(box.north, lat)
    box.west = Math.min(box.west, lng)
    box.east = Math.max(box.east, lng)
    const turned = lng < 0 ? lng + 360 : lng
    west = Math.min(west, turned)
    east = Math.max(east, turned)
  }
  return east - west < box.east - box.west ? { ...box, west, east } : box
}
