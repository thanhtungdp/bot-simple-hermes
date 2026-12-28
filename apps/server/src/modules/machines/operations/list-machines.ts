import { Machine } from '@simple/contracts'
import { z } from 'zod'
import { defineOperation } from '../../../kernel/operation'
import { findMachines } from '../machines.repo'

export const listMachines = defineOperation({
  name: 'machines.list',
  summary: 'Các máy đã thêm, đang bật hay tắt và có những agent nào',
  kind: 'query',
  input: z.object({}),
  output: z.object({ items: z.array(Machine) }),
  permission: 'agents.manage',
  http: { method: 'GET', path: '/v1/machines' },
  handler: async (ctx) => ({ items: await findMachines(ctx.tx) }),
})
