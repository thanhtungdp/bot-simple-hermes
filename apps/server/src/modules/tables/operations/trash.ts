import { TrashItem } from '@simple/contracts'
import { z } from 'zod'
import { defineOperation } from '../../../kernel/operation'
import { findTrash } from '../trash.repo'

export const listTrash = defineOperation({
  name: 'trash.list',
  summary: 'Bộ dữ liệu, bảng, cột và dòng đã xóa trong 30 ngày qua',
  kind: 'query',
  input: z.object({}),
  output: z.object({ items: z.array(TrashItem) }),
  permission: 'data.write',
  http: { method: 'GET', path: '/v1/data-trash' },
  mcp: { expose: true },
  handler: async ({ tx, principal }) => ({ items: await findTrash(tx, principal) }),
})
