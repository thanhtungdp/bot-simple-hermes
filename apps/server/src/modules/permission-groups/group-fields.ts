import { GROUP_PERMISSIONS, Id } from '@simple/contracts'
import { z } from 'zod'

const MAX_AGENTS = 200

/** Phần tạo nhóm và sửa nhóm cùng dùng. */
export const GroupFields = {
  name: z.string().trim().min(1).max(60),
  permissions: z.array(z.enum(GROUP_PERMISSIONS)),
  agentIds: z.array(Id).max(MAX_AGENTS).describe('Các bot giới hạn mà nhóm được dùng thêm'),
}
