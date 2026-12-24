import { AgentBusyMode, AgentMemory, BotShape, Emoji } from '@simple/contracts'
import { z } from 'zod'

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
