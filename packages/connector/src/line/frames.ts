/**
 * Khung dữ liệu trên đường dây giữa máy chạy bot và Simple. Mỗi khung gồm 1 byte loại, 1 byte cờ,
 * 4 byte số luồng, rồi tới nội dung. Đường dây không biết gì về Hermes hay agent nào khác.
 */
export const FRAME = {
  /** Mở luồng, nội dung là JSON. */
  open: 1,
  /** Trả lời lời mở, nội dung là JSON. */
  head: 2,
  data: 3,
  text: 4,
  binary: 5,
  /** Bên gửi hết dữ liệu. */
  end: 6,
  /** Đóng cả hai chiều sau khi phần đang chờ đã gửi xong, nội dung là JSON. */
  close: 7,
  /** Bỏ ngay, không chờ phần còn lại, nội dung là JSON. */
  reset: 8,
  /** Bên nhận đã dùng xong chừng này byte, bên gửi được gửi tiếp. */
  credit: 9,
  /** Lời chào của máy, luôn ở luồng 0. */
  hello: 10,
} as const
export type FrameType = (typeof FRAME)[keyof typeof FRAME]

const HEADER = 6
const FIN = 1
const TYPES = new Set<number>(Object.values(FRAME))

export interface Frame {
  type: FrameType
  stream: number
  /** Mảnh cuối của một tin. */
  last: boolean
  body: Buffer
}

export function encode({ type, stream, last, body }: Frame): Buffer {
  const frame = Buffer.allocUnsafe(HEADER + body.length)
  frame.writeUInt8(type, 0)
  frame.writeUInt8(last ? FIN : 0, 1)
  frame.writeUInt32BE(stream, 2)
  body.copy(frame, HEADER)
  return frame
}

/** Trả về `undefined` khi không phải khung hợp lệ. Loại lạ là của bản mới hơn. */
export function decode(data: Buffer): Frame | undefined {
  if (data.length < HEADER) return undefined
  const type = data.readUInt8(0)
  if (!TYPES.has(type)) return undefined
  return {
    type: type as FrameType,
    last: (data.readUInt8(1) & FIN) !== 0,
    stream: data.readUInt32BE(2),
    body: data.subarray(HEADER),
  }
}
