import { uuidv7 } from '@simple/db'
import sharp, { type Sharp } from 'sharp'
import { AppError } from '../kernel/errors'
import type { Storage } from './storage'

/** Trần số điểm ảnh, để một ảnh nén khéo không làm cạn bộ nhớ. */
const MAX_PIXELS = 40_000_000

/** Ảnh nhận từ người dùng luôn được vẽ lại, nên không mang theo gì ngoài điểm ảnh. */
export async function redraw(base64: string, draw: (image: Sharp) => Sharp): Promise<Buffer> {
  const source = sharp(Buffer.from(base64, 'base64'), { limitInputPixels: MAX_PIXELS })
  try {
    return await draw(source.rotate()).toBuffer()
  } catch {
    throw new AppError('bad_request', 'Không đọc được ảnh này. Hãy chọn ảnh PNG hoặc JPG')
  }
}

export async function putImage(storage: Storage, folder: string, data: Buffer, mime: string) {
  const id = uuidv7()
  await storage.put(`${folder}/${id}`, data, data.length, mime)
  return id
}
