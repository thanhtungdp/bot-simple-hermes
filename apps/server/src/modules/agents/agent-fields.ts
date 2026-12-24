import { AgentBusyMode, AgentMemory, BotShape, Emoji } from '@simple/contracts'
import { z } from 'zod'

/** Lời dặn cách làm việc, nằm trong profile trên máy chủ bot. */
export const Instructions = z.string().trim().max(20_000)

/** Phần tạo bot và sửa bot cùng dùng. */
export const AgentProfileFields = {
  name: z.string().trim().min(1).max(60),
  role: z.string().trim().max(120),
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/),
  shape: BotShape,
  reviewFiles: z.boolean(),
  busyMode: AgentBusyMode,
  memory: AgentMemory,
  startReaction: Emoji.nullable(),
  doneReaction: Emoji.nullable(),
}
