import { z } from 'zod'
import { Id, Timestamp } from './common'
import { FileInfo } from './files'
import { Person } from './users'

export const BoardKind = z.enum(['pin', 'note', 'poll', 'reminder'])
export type BoardKind = z.infer<typeof BoardKind>

/** Một mục trên bảng tin của cuộc trò chuyện: tin ghim, ghi chú, bình chọn hoặc nhắc hẹn. */
export const BoardItem = z.object({
  id: Id,
  conversationId: Id,
  kind: BoardKind,
  /** Nội dung ghi chú, câu hỏi bình chọn, việc cần nhắc, hoặc phần đầu của tin được ghim. */
  text: z.string(),
  message: z
    .object({
      id: Id,
      seq: z.number().int(),
      threadId: Id.nullable(),
      topicId: Id.nullable().default(null),
      senderName: z.string(),
      files: z.array(FileInfo).default([]),
    })
    .nullable()
    .describe('Tin được ghim'),
  options: z.array(z.object({ text: z.string(), voters: z.array(Person) })),
  dueAt: Timestamp.nullable().describe('Giờ nhắc'),
  /** Đã nhắc xong. */
  done: z.boolean(),
  createdBy: Person.nullable(),
  createdAt: Timestamp,
})
export type BoardItem = z.infer<typeof BoardItem>

/** Số mục nhiều nhất trên một bảng tin. */
export const MAX_BOARD_ITEMS = 200

const BoardText = z.string().trim().min(1).max(1000)

export const NewBoardItem = z.object({
  kind: BoardKind,
  text: BoardText.optional().describe('Bắt buộc, trừ khi ghim tin'),
  messageId: Id.optional().describe('Tin cần ghim'),
  options: z
    .array(z.string().trim().min(1).max(200))
    .min(2)
    .max(10)
    .optional()
    .describe('Các lựa chọn của bình chọn'),
  dueAt: z.iso.datetime({ offset: true }).optional().describe('Giờ nhắc'),
})
export type NewBoardItem = z.infer<typeof NewBoardItem>
