import { z } from 'zod'
import { Agent, Approval } from './agents'
import { AvatarId, Id, Timestamp } from './common'
import { Emoji } from './emoji'
import { FileGroup, FileInfo } from './files'
import { MAX_MESSAGE_LENGTH, MESSAGE_TTLS } from './limits'
import { Topic, TopicIcon } from './topics'
import { Person, WallpaperId } from './users'

export const ConversationKind = z.enum(['direct', 'channel'])

export const SenderKind = z.enum(['user', 'agent', 'webhook', 'system'])

export const Mention = z.object({ kind: z.enum(['user', 'agent']), id: Id, name: z.string() })
export type Mention = z.infer<typeof Mention>

/** Một cảm xúc và những người hoặc bot đã thả, ai thả trước đứng trước. */
export const Reaction = z.object({ emoji: Emoji, users: z.array(Person) })
export type Reaction = z.infer<typeof Reaction>

/** File bot làm ra phải có người duyệt trước khi gửi ra ngoài. */
export const FileReview = z.object({
  status: z.enum(['waiting', 'approved', 'returned']),
  by: z.string().nullable(),
  at: Timestamp.nullable(),
})
export type FileReview = z.infer<typeof FileReview>

/** Phần đầu của tin được trích dẫn. */
export const Quote = z.object({
  id: Id,
  seq: z.number().int(),
  sender: z.object({ kind: SenderKind, id: Id.nullable(), name: z.string() }),
  text: z.string(),
  files: z.array(FileInfo).describe('File đầu tiên của tin đó, nếu có.'),
  expiresAt: Timestamp.nullable(),
  erased: z.boolean(),
})
export type Quote = z.infer<typeof Quote>

/** Người hoặc bot đã viết ra một tin. */
export const Sender = z.object({ kind: SenderKind, id: Id.nullable(), name: z.string() })
export type Sender = z.infer<typeof Sender>

export const Message = z.object({
  id: Id,
  conversationId: Id,
  seq: z.number().int().describe('Số thứ tự tăng dần trong cuộc trò chuyện, dùng để đồng bộ.'),
  sender: z.object({ kind: SenderKind, id: Id.nullable(), name: z.string() }),
  text: z.string(),
  files: z.array(FileInfo).default([]),
  threadId: Id.nullable().default(null).describe('Tin mở đầu luồng trả lời chứa tin này.'),
  topicId: Id.nullable()
    .default(null)
    .describe('Topic chứa tin này. Rỗng là topic chung, hoặc kênh không chia topic.'),
  replyTo: Quote.nullable().default(null).describe('Tin được trích dẫn.'),
  mentions: z.array(Mention).default([]).describe('Những người và bot được gọi bằng @ trong kênh.'),
  reactions: z.array(Reaction).default([]),
  clientId: z.string().nullable(),
  runId: Id.nullable(),
  spoken: z.boolean().default(false).describe('Nói trong cuộc gọi thoại với bot.'),
  forwardedFrom: Sender.nullable()
    .default(null)
    .describe('Người viết ra tin gốc, khi tin này được chuyển tiếp từ nơi khác.'),
  review: FileReview.nullable().default(null),
  createdAt: Timestamp,
  expiresAt: Timestamp.nullable().default(null).describe('Tin tự xóa sau giờ này.'),
  erased: z.boolean().default(false).describe('Tin đã tự xóa, không còn nội dung và file.'),
  replies: z
    .number()
    .int()
    .optional()
    .describe('Số tin trong luồng trả lời của tin này. Chỉ có khi đọc danh sách tin.'),
})
export type Message = z.infer<typeof Message>

export const AgentLook = Agent.pick({
  id: true,
  name: true,
  role: true,
  color: true,
  shape: true,
  avatar: true,
})
export type AgentLook = z.infer<typeof AgentLook>

/** Lệnh đang chờ quản trị duyệt, kèm đủ thông tin để quyết định mà không cần mở cuộc trò chuyện. */
export const PendingApproval = Approval.extend({
  runId: Id,
  agent: AgentLook,
  requestedBy: z.string(),
  /** Phần đầu của tin đã giao việc. */
  task: z.string(),
  createdAt: Timestamp,
})
export type PendingApproval = z.infer<typeof PendingApproval>

/** Tin có file đang chờ quản trị duyệt. */
export const PendingReview = z.object({
  message: Message,
  agent: AgentLook,
  requestedBy: z.string(),
})
export type PendingReview = z.infer<typeof PendingReview>

/** Số giờ mà tin mới được giữ lại: 1 ngày, 7 ngày hoặc 90 ngày. */
export const MessageTtl = z.union(MESSAGE_TTLS.map((hours) => z.literal(hours)))

/** Lọc kho ảnh, file và link. */
export const SharedFilter = z.object({
  search: z
    .string()
    .trim()
    .max(100)
    .optional()
    .describe('Tìm theo tên file, trong tin có link, và theo tên người gửi'),
  type: FileGroup.optional().describe('Loại file, chỉ dùng khi kind là file'),
  senderId: Id.optional().describe('Người hoặc bot đã gửi'),
  since: z.iso.datetime({ offset: true }).optional().describe('Chỉ lấy từ lúc này trở đi'),
})
export type SharedFilter = z.infer<typeof SharedFilter>

export const SharedFile = z.object({
  file: FileInfo,
  conversationId: Id,
  messageId: Id,
  seq: z.number().int(),
  threadId: Id.nullable().default(null),
  topicId: Id.nullable().default(null),
  senderName: z.string(),
  createdAt: Timestamp,
})
export type SharedFile = z.infer<typeof SharedFile>

export const SharedLink = SharedFile.omit({ file: true }).extend({ url: z.string() })
export type SharedLink = z.infer<typeof SharedLink>

/** Hình đại diện của kênh nhóm. */
export const ChannelLook = z.object({
  icon: z
    .union([z.literal(['users', 'letters']), TopicIcon])
    .describe('Một emoji, `users` là hình nhiều người, `letters` là chữ cái đầu của tên.'),
  color: z
    .string()
    .regex(/^[a-z]{1,20}$/)
    .describe('Tên màu đơn sắc hoặc gradient trong bộ màu của Simple.'),
})
export type ChannelLook = z.infer<typeof ChannelLook>

export const Conversation = z.object({
  id: Id,
  kind: ConversationKind,
  title: z.string(),
  look: ChannelLook.nullable().default(null).describe('Rỗng là hình mặc định.'),
  avatar: AvatarId.default(null).describe('Ảnh của kênh nhóm, thay cho icon.'),
  agent: AgentLook.nullable().describe('Bot của cuộc nhắn riêng với bot.'),
  peer: Person.nullable()
    .default(null)
    .describe('Người bên kia của cuộc nhắn riêng giữa hai người.'),
  agents: z.array(AgentLook).describe('Mọi bot có mặt ở đây.'),
  memberCount: z.number().int(),
  createdBy: Id.nullable(),
  lastSeq: z.number().int(),
  lastReadSeq: z.number().int(),
  lastMessage: Message.nullable(),
  /** Ba lựa chọn riêng của người đang xem. */
  muted: z.boolean().describe('Chỉ báo khi được gọi bằng @.'),
  pinned: z.boolean().describe('Luôn nằm trên đầu danh sách.'),
  wallpaper: WallpaperId.nullable()
    .default(null)
    .describe('Hình nền riêng cho nơi này. Rỗng là theo lựa chọn chung.'),
  ttlHours: MessageTtl.nullable(),
  topicsEnabled: z.boolean().default(false),
  topics: z.array(Topic).default([]).describe('Rỗng khi kênh không chia topic.'),
  record: z
    .object({ tableId: Id, id: Id })
    .nullable()
    .default(null)
    .describe('Có khi đây là phần bình luận của một dòng trong mục Dữ liệu.'),
  createdAt: Timestamp,
})
export type Conversation = z.infer<typeof Conversation>

export const ChannelTitle = z.string().trim().min(1).max(120)
export const MessageText = z.string().trim().min(1).max(MAX_MESSAGE_LENGTH)
