import { z } from 'zod'
import { Id } from './common'
import { FILE_GROUPS } from './file-groups'

export const FileGroup = z.enum(Object.keys(FILE_GROUPS) as [keyof typeof FILE_GROUPS])

export const FileInfo = z.object({
  id: Id,
  name: z.string(),
  mime: z.string(),
  size: z.number().int(),
  /** Có với ảnh, để chừa đúng chỗ trước khi ảnh tải xong. */
  width: z.number().int().nullable(),
  height: z.number().int().nullable(),
  duration: z
    .number()
    .int()
    .nullable()
    .default(null)
    .describe('Số giây, chỉ có với tin thoại thu trong app.'),
  hasPreview: z.boolean().describe('Có ảnh thu nhỏ, lấy bằng ?preview=true'),
})
export type FileInfo = z.infer<typeof FileInfo>

export const FileName = z.string().trim().min(1).max(200)
