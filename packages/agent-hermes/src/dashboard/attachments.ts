import type { InputFile } from '@simple/agent-core'
import { z } from 'zod'
import type { HermesSocket } from './socket'

const UPLOAD_TIMEOUT_MS = 300_000
const MAX_IMAGE_BYTES = 25 * 1024 * 1024
/** Các loại ảnh Hermes đưa thẳng cho mô hình nhìn. Ảnh khác được gửi như file thường. */
const VISIBLE = new Set(['image/png', 'image/jpeg', 'image/gif', 'image/webp'])

const Attached = z.looseObject({ ref_text: z.string() })

/** Gửi file sang Hermes và trả về phần chữ cần thêm vào tin để bot biết có file. */
export async function attachFiles(
  socket: HermesSocket,
  session: string,
  files: InputFile[],
): Promise<string[]> {
  const notes: string[] = []
  for (const file of files) {
    const content = (await file.read()).toString('base64')
    if (VISIBLE.has(file.mime) && file.size <= MAX_IMAGE_BYTES) {
      const params = { session_id: session, content_base64: content, filename: file.name }
      await socket.call('image.attach_bytes', params, z.unknown(), UPLOAD_TIMEOUT_MS)
      notes.push(`[${file.name}]`)
      continue
    }
    const data = `data:${file.mime};base64,${content}`
    const params = { session_id: session, name: file.name, data_url: data }
    const { ref_text } = await socket.call('file.attach', params, Attached, UPLOAD_TIMEOUT_MS)
    notes.push(ref_text)
  }
  return notes
}
