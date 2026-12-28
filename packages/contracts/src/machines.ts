import { z } from 'zod'
import { Id, Timestamp } from './common'

/** Các loại agent chạy được qua Connector. Thêm Claude, OpenCode và các loại khác ở đây. */
export const MachineAgentKind = z.enum(['hermes'])
export type MachineAgentKind = z.infer<typeof MachineAgentKind>

export const MachineAgent = z.object({
  kind: z.string(),
  version: z.string().nullable(),
  problem: z
    .enum(['outdated', 'broken'])
    .nullable()
    .describe('outdated: bản quá cũ. broken: có cài nhưng không chạy được.'),
})
export type MachineAgent = z.infer<typeof MachineAgent>

export const Machine = z.object({
  id: Id,
  name: z.string(),
  status: z
    .enum(['pending', 'online', 'offline'])
    .describe('pending: đang chờ chạy lệnh cài, hoặc đã bị ngắt.'),
  hostname: z.string().nullable(),
  platform: z.string().nullable(),
  version: z.string().nullable(),
  agents: z.array(MachineAgent),
  seenAt: Timestamp.nullable(),
  createdAt: Timestamp,
})
export type Machine = z.infer<typeof Machine>

export const MachineInvite = z.object({
  machine: Machine,
  command: z.string().describe('Lệnh chạy một lần trên máy đó. Chỉ hiện một lần.'),
  expiresAt: Timestamp,
})
export type MachineInvite = z.infer<typeof MachineInvite>
