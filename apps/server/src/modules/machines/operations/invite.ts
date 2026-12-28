import { Id, MachineInvite } from '@simple/contracts'
import { z } from 'zod'
import { defineOperation, type OperationContext } from '../../../kernel/operation'
import { insertMachine, renewCode, toMachine } from '../machines.repo'

const invite = (
  { services }: OperationContext,
  { row, code }: Awaited<ReturnType<typeof insertMachine>>,
) => ({
  machine: toMachine(row),
  command: `curl -fsSL ${new URL('/connect', services.config.PUBLIC_URL).href} | sh -s ${code}`,
  expiresAt: row.codeExpiresAt?.toISOString() ?? new Date().toISOString(),
})

export const addMachine = defineOperation({
  name: 'machines.add',
  summary: 'Thêm một máy đang chạy agent. Trả về lệnh để chạy một lần trên máy đó',
  kind: 'mutation',
  input: z.object({ name: z.string().trim().min(1).max(80) }),
  output: MachineInvite,
  permission: 'agents.manage',
  http: { method: 'POST', path: '/v1/machines' },
  secretOutput: true,
  handler: async (ctx, { name }) =>
    invite(ctx, await insertMachine(ctx.tx, { name, createdBy: ctx.userId })),
})

export const renewMachineCode = defineOperation({
  name: 'machines.renewCode',
  summary: 'Lấy lệnh mới cho một máy đã ngắt, đã cài lại hoặc để quá hạn mã cũ',
  kind: 'mutation',
  input: z.object({ id: Id }),
  output: MachineInvite,
  permission: 'agents.manage',
  http: { method: 'POST', path: '/v1/machines/:id/code' },
  secretOutput: true,
  handler: async (ctx, { id }) => invite(ctx, await renewCode(ctx.tx, id)),
})
