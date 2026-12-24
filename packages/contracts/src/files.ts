import { z } from 'zod'
import { Id } from './common'

export const FileInfo = z.object({
  id: Id,
  name: z.string(),
  mime: z.string(),
  size: z.number().int(),
  /** Có với ảnh, để chừa đúng chỗ trước khi ảnh tải xong. */
  width: z.number().int().nullable(),
  height: z.number().int().nullable(),
  hasPreview: z.boolean().describe('Có ảnh thu nhỏ, lấy bằng ?preview=true'),
})
export type FileInfo = z.infer<typeof FileInfo>

export const FileName = z.string().trim().min(1).max(200)
