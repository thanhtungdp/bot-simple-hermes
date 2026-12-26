import { z } from 'zod'
import { Id, Timestamp } from './common'
import { Filter } from './tables'

export const MAX_AUTOMATIONS = 30
export const MAX_ACTIONS = 5
const MAX_TEMPLATE = 2_000

/** Lúc nào thì chạy. Dòng nhập từ file không kích hoạt gì, để một lần nhập không gửi hàng nghìn tin. */
export const AutomationTrigger = z.discriminatedUnion('type', [
  z.object({ type: z.literal('created') }).describe('Có dòng mới'),
  z
    .object({
      type: z.literal('updated'),
      field: z
        .string()
        .min(1)
        .max(80)
        .nullable()
        .describe('Mã hoặc tên cột. Trống là sửa ô nào cũng chạy'),
    })
    .describe('Dòng được sửa. Kèm filter để chờ đúng giá trị, ví dụ Trạng thái là Đã giao'),
  z
    .object({
      type: z.literal('date'),
      field: z.string().min(1).max(80).describe('Mã hoặc tên cột ngày'),
      days: z.number().int().min(-365).max(365).describe('-3 là trước 3 ngày, 0 là đúng ngày'),
      hour: z.number().int().min(0).max(23).describe('Giờ chạy trong ngày, giờ Việt Nam'),
    })
    .describe('Mỗi ngày một lần, với các dòng tới ngày'),
])
export type AutomationTrigger = z.infer<typeof AutomationTrigger>

const Template = z
  .string()
  .trim()
  .min(1)
  .max(MAX_TEMPLATE)
  .describe('Tên cột đặt trong {…} được thay bằng giá trị của dòng. @{Phụ trách} thì gọi người đó')

export const AutomationAction = z.discriminatedUnion('type', [
  z
    .object({ type: z.literal('message'), conversationId: Id, text: Template })
    .describe('Nhắn vào một cuộc trò chuyện mà người tạo đang ở trong'),
  z
    .object({ type: z.literal('bot'), agentId: Id, text: Template })
    .describe('Giao việc cho bot trong bình luận của dòng'),
  z
    .object({ type: z.literal('webhook'), url: z.url({ protocol: /^https?$/ }).max(2_000) })
    .describe('Gửi dòng sang phần mềm khác. Cần quyền quản lý webhook, và chỉ đặt được trên web'),
])
export type AutomationAction = z.infer<typeof AutomationAction>

const Actions = z.array(AutomationAction).min(1).max(MAX_ACTIONS)

export const AutomationRun = z.object({
  id: Id,
  status: z.enum(['pending', 'done', 'skipped', 'failed']),
  test: z.boolean(),
  count: z.number().int().describe('Số dòng đã xử lý'),
  error: z.string().nullable(),
  createdAt: Timestamp,
})
export type AutomationRun = z.infer<typeof AutomationRun>

export const NewAutomation = z.object({
  name: z.string().trim().min(1).max(80),
  trigger: AutomationTrigger,
  filter: Filter.default({ match: 'all', conditions: [] }).describe('Chỉ chạy với các dòng khớp'),
  actions: Actions,
})
export type NewAutomation = z.input<typeof NewAutomation>

export const Automation = NewAutomation.extend({
  id: Id,
  tableId: Id,
  enabled: z.boolean(),
  filter: Filter,
  ownerName: z.string().nullable().describe('Tự động hóa chạy bằng quyền của người này'),
  lastRun: AutomationRun.nullable(),
})
export type Automation = z.infer<typeof Automation>
