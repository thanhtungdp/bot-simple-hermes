import { z } from 'zod'
import { Id } from './common'

export const TopicTitle = z.string().trim().min(1).max(80)
export const TopicIcon = z
  .string()
  .max(16)
  .regex(/^\p{Extended_Pictographic}[\p{Extended_Pictographic}\p{M}\p{Cf}\p{Sk}]*$/u)
  .describe('Một biểu tượng cảm xúc')

/** Một topic trong kênh nhóm, nhìn từ phía người đang xem. */
export const Topic = z.object({
  id: Id,
  number: z.number().int().describe('Dùng làm message_thread_id khi nhắn bằng mã của bot.'),
  title: z.string(),
  icon: z.string(),
  general: z.boolean().describe('Topic chung: tin ở đây có topicId rỗng.'),
  task: z
    .boolean()
    .describe('Thread của chế độ Làm việc: một việc giao cho bot, không hiện trong Nhắn tin.'),
  pinned: z.boolean(),
  closed: z.boolean().describe('Chỉ người quản lý kênh còn nhắn được.'),
  createdBy: Id.nullable(),
  lastSeq: z.number().int(),
  unread: z.number().int(),
  muted: z.boolean().describe('Chỉ báo khi được gọi bằng @.'),
})
export type Topic = z.infer<typeof Topic>
