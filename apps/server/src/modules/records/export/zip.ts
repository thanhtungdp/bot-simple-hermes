import { pipeline, Readable } from 'node:stream'
import { crc32, createDeflateRaw } from 'node:zlib'

export interface ZipEntry {
  name: string
  content: Iterable<string> | AsyncIterable<string>
}

const VERSION = 20
/** Bit 3: kích thước nằm sau nội dung, vì lúc bắt đầu gửi còn chưa biết. Bit 11: tên là UTF-8. */
const FLAGS = 0x0808
const DEFLATE = 8
/** 1/1/1980, ngày nhỏ nhất mà định dạng zip ghi được. */
const DATE = 0x21
const MAX_SIZE = 0xffff_ffff

const u16 = (value: number) => {
  const bytes = Buffer.alloc(2)
  bytes.writeUInt16LE(value)
  return bytes
}
const u32 = (value: number) => {
  const bytes = Buffer.alloc(4)
  bytes.writeUInt32LE(value)
  return bytes
}

/** Nén thành file zip trong lúc gửi, nên bảng triệu dòng cũng không nằm hết trong bộ nhớ. */
export async function* zip(entries: readonly ZipEntry[]): AsyncGenerator<Buffer> {
  const directory: Buffer[] = []
  let offset = 0
  for (const { name, content } of entries) {
    const start = offset
    const path = Buffer.from(name)
    const common = [u16(VERSION), u16(FLAGS), u16(DEFLATE), u16(0), u16(DATE)]
    const head = Buffer.concat([
      Buffer.from('PK\x03\x04'),
      ...common,
      ...[u32(0), u32(0), u32(0), u16(path.length), u16(0)],
      path,
    ])
    yield head
    let crc = 0
    let size = 0
    let packed = 0
    const measured = async function* () {
      for await (const text of content) {
        const bytes = Buffer.from(text)
        crc = crc32(bytes, crc)
        size += bytes.length
        yield bytes
      }
    }
    // Lỗi khi đọc dữ liệu đi tiếp qua `deflate` tới vòng lặp dưới, nên không cần nghe ở đây.
    const deflate = pipeline(Readable.from(measured()), createDeflateRaw({ level: 4 }), () => {})
    for await (const chunk of deflate as AsyncIterable<Buffer>) {
      packed += chunk.length
      yield chunk
    }
    offset += head.length + packed + 16
    if (size > MAX_SIZE || offset > MAX_SIZE) throw new Error('File quá lớn so với định dạng zip')
    const sizes = [u32(crc), u32(packed), u32(size)]
    yield Buffer.concat([Buffer.from('PK\x07\x08'), ...sizes])
    directory.push(
      Buffer.concat([
        Buffer.from('PK\x01\x02'),
        u16(VERSION),
        ...common,
        ...sizes,
        ...[u16(path.length), u16(0), u16(0), u16(0), u16(0), u32(0), u32(start)],
        path,
      ]),
    )
  }
  const list = Buffer.concat(directory)
  const count = u16(entries.length)
  yield Buffer.concat([
    list,
    Buffer.from('PK\x05\x06'),
    ...[u16(0), u16(0), count, count, u32(list.length), u32(offset), u16(0)],
  ])
}
