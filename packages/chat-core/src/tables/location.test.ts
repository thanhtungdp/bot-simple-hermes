import { formatLocation, parseLocation, shortMapLink } from '@simple/contracts'
import { describe, expect, it } from 'vitest'

const read = (text: string) => {
  const found = parseLocation(text)
  return found && formatLocation(found)
}
const HCM = '10.7769, 106.7009'

describe('đọc vị trí', () => {
  it.each([
    ['10.7769, 106.7009', HCM],
    ['10.7769 106.7009', HCM],
    ['(10.7769,106.7009)', HCM],
    ['10,7769; 106,7009', HCM],
    ['-33.8568, 151.2153', '-33.8568, 151.2153'],
    ['10.7769° N, 106.7009° E', HCM],
    ['10°46\'36.8"N 106°42\'03.2"E', '10.776889, 106.700889'],
    ['33°51\'24.5"S 151°12\'55.1"E', '-33.856806, 151.215306'],
  ])('gõ hoặc chép %s', (text, expected) => {
    expect(read(text)).toBe(expected)
  })

  it.each([
    // Ghim đúng địa điểm được ưu tiên hơn tâm khung bản đồ.
    [
      'https://www.google.com/maps/place/Ch%E1%BB%A3+B%E1%BA%BFn+Th%C3%A0nh/@10.7721148,106.6960897,17z/data=!3m1!4b1!4m6!3m5!1s0x31752f3f:0xb5!8m2!3d10.7721095!4d106.6982784!16s',
      '10.772109, 106.698278',
    ],
    ['https://www.google.com/maps/@10.7769,106.7009,15z', HCM],
    ['https://www.google.com/maps?q=10.7769,106.7009', HCM],
    ['https://maps.google.com/?q=loc:10.7769,106.7009&z=14', HCM],
    ['https://www.google.com/maps/search/?api=1&query=10.7769%2C106.7009', HCM],
    ['https://www.google.com/maps/search/10.7769,+106.7009?entry=tts', HCM],
    [
      'https://www.google.com/maps/dir/?api=1&origin=21.0278,105.8342&destination=10.7769,106.7009',
      HCM,
    ],
    [
      "https://www.google.com/maps/place/10%C2%B046'36.8%22N+106%C2%B042'03.2%22E/",
      '10.776889, 106.700889',
    ],
    ['https://www.google.com/maps/embed?pb=!1m18!2d106.7009!3d10.7769!2m3', HCM],
    ['https://maps.apple.com/?ll=10.7769,106.7009&q=X', HCM],
    ['https://www.openstreetmap.org/?mlat=10.7769&mlon=106.7009#map=15/1/2', HCM],
    ['https://www.openstreetmap.org/#map=15/10.7769/106.7009', HCM],
    ['geo:10.7769,106.7009?z=15', HCM],
    ['Gặp ở đây nhé https://www.google.com/maps?q=10.7769,106.7009', HCM],
  ])('dán link %s', (link, expected) => {
    expect(read(link)).toBe(expected)
  })

  it.each(['', '12, 5, 7', '91, 10', '10, 181', '12 Lê Lợi, Quận 1', 'https://example.com', '5'])(
    'không nhận %s',
    (text) => expect(parseLocation(text)).toBeNull(),
  )

  it('nhận ra link rút gọn', () => {
    expect(shortMapLink('Đây https://maps.app.goo.gl/AbC-1_2 nhé')).toBe(
      'https://maps.app.goo.gl/AbC-1_2',
    )
    expect(shortMapLink('https://evil.example/maps.app.goo.gl/x')).toBeUndefined()
  })
})
