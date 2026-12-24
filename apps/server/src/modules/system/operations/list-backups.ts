import { Backup } from '@simple/contracts'
import { z } from 'zod'
import { defineOperation } from '../../../kernel/operation'
import { listBackups as readBackups } from '../backup/backups'

export const listBackups = defineOperation({
  name: 'backups.list',
  summary: 'Các bản sao lưu đang giữ trên máy chủ, mới nhất trước',
  kind: 'query',
  input: z.object({}),
  output: z.object({ items: z.array(Backup) }),
  permission: 'system.manage',
  http: { method: 'GET', path: '/v1/backups' },
  handler: async ({ services }) => ({ items: await readBackups(services.config) }),
})
