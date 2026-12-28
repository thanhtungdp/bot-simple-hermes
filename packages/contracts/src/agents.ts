import { z } from 'zod'
import { AvatarId, Id, Timestamp } from './common'
import { Emoji } from './emoji'

export const BotShape = z.enum(['round', 'square', 'hex'])
export type BotShape = z.infer<typeof BotShape>

/** `restricted` là chỉ những người được chọn. Quản trị luôn dùng được mọi bot. */
export const AgentAccess = z.enum(['everyone', 'restricted'])
/** Ai duyệt lệnh rủi ro: chính người giao việc, hoặc phải là quản trị. */
export const AgentApprover = z.enum(['requester', 'managers'])

/** Có tin mới trong lúc bot đang làm việc cũ: chờ, chen vào việc đang làm, hoặc bỏ việc cũ. */
export const AgentBusyMode = z.enum(['queue', 'steer', 'interrupt'])
/** Trong kênh nhóm, bot nhớ riêng từng chủ đề hay nối cả kênh thành một mạch. */
export const AgentMemory = z.enum(['thread', 'channel'])

export const AgentSkill = z.object({
  name: z.string(),
  description: z.string(),
  category: z.string().nullable(),
  enabled: z.boolean(),
})
export type AgentSkill = z.infer<typeof AgentSkill>

export const Agent = z.object({
  id: Id,
  serverId: Id,
  profile: z.string().nullable(),
  name: z.string(),
  role: z.string(),
  color: z.string(),
  shape: BotShape,
  avatar: AvatarId.default(null).describe('Ảnh thay cho hình khối. Rỗng là không có.'),
  enabled: z.boolean(),
  access: AgentAccess,
  approver: AgentApprover,
  reviewFiles: z.boolean().describe('File bot làm ra phải được duyệt.'),
  busyMode: AgentBusyMode,
  memory: AgentMemory,
  startReaction: Emoji.nullable().describe('Cảm xúc bot thả khi nhận việc. Rỗng là không thả.'),
  doneReaction: Emoji.nullable().describe('Cảm xúc thay vào khi trả lời xong.'),
})
export type Agent = z.infer<typeof Agent>

/** `hermes` nối qua dashboard. `hermes-api` là đường dự phòng qua API server. */
export const AgentServerKind = z.enum(['hermes', 'hermes-api'])
export type AgentServerKind = z.infer<typeof AgentServerKind>

export const AgentProfile = z.object({
  id: z.string().nullable().describe('Rỗng là bot mặc định của máy chủ.'),
  name: z.string(),
  model: z.string().nullable(),
})
export type AgentProfile = z.infer<typeof AgentProfile>

/** Bot do mô hình phác ra từ một câu yêu cầu, chờ người dùng xem lại rồi mới tạo. */
export const BotDraft = z.object({
  name: z.string(),
  role: z.string(),
  instructions: z.string().describe('Lời dặn cách làm việc, ghi vào profile của bot.'),
})
export type BotDraft = z.infer<typeof BotDraft>

export const AgentServer = z.object({
  id: Id,
  kind: AgentServerKind,
  name: z.string(),
  baseUrl: z.string().describe('Rỗng khi nối qua một máy đã cài Connector.'),
  machine: z
    .object({ id: Id, online: z.boolean() })
    .nullable()
    .describe('Máy đang giữ đường dây tới Simple. Rỗng khi Simple tự gọi tới `baseUrl`.'),
  maxConcurrentRuns: z.number().int(),
  createdAt: Timestamp,
})
export type AgentServer = z.infer<typeof AgentServer>

export const RunStatus = z.enum(['queued', 'running', 'waiting', 'completed', 'failed', 'stopped'])
export type RunStatus = z.infer<typeof RunStatus>

export const RunStep = z.object({
  id: Id,
  label: z.string(),
  detail: z.string().nullable(),
  status: z.enum(['running', 'done', 'failed']),
})
export type RunStep = z.infer<typeof RunStep>

export const Approval = z.object({
  id: Id,
  kind: z
    .enum(['approval', 'question', 'rows'])
    .describe('rows: bot xin đọc nhiều dòng dữ liệu hơn mức cho phép'),
  title: z.string(),
  detail: z.string().nullable(),
  choices: z.array(z.string()).describe('Rỗng nghĩa là trả lời bằng chữ tự do.'),
  decision: z.string().nullable(),
})
export type Approval = z.infer<typeof Approval>

export const Run = z.object({
  id: Id,
  conversationId: Id,
  agentId: Id,
  triggerMessageId: Id,
  /** Chủ đề trong kênh nhóm mà bot đang làm. Cuộc nhắn riêng thì rỗng. */
  threadId: Id.nullable(),
  topicId: Id.nullable().default(null),
  requestedBy: Id.nullable(),
  /** Phần đầu của tin đã giao việc. */
  title: z.string(),
  status: RunStatus,
  error: z.string().nullable(),
  steps: z.array(RunStep),
  approval: Approval.nullable(),
  machineOff: z.boolean().default(false).describe('Đang chờ vì máy chạy bot đang tắt.'),
  mergedInto: Id.nullable().describe('Lượt đang làm mà tin này được chen vào.'),
  createdAt: Timestamp,
})
export type Run = z.infer<typeof Run>
