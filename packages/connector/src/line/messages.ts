import { z } from 'zod'

/** Đổi khi khung hoặc các tin dưới đây thay đổi theo cách bản cũ không hiểu. */
export const LINE_VERSION = 1

const Headers = z.record(z.string(), z.union([z.string(), z.array(z.string())]))

/**
 * Mở một luồng tới agent trên máy. `http` và `ws` cho agent có máy chủ tại chỗ, như Hermes và
 * OpenCode. Agent nói chuyện qua stdin và stdout, như Claude hay Pi, sẽ thêm kiểu `stdio` ở đây.
 */
export const Open = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('http'),
    agent: z.string(),
    method: z.string(),
    path: z.string().startsWith('/'),
    headers: Headers,
  }),
  z.object({
    kind: z.literal('ws'),
    agent: z.string(),
    path: z.string().startsWith('/'),
    headers: Headers,
  }),
])
export type Open = z.infer<typeof Open>

export const Head = z.object({ status: z.number().int(), headers: Headers.default({}) })
export type Head = z.infer<typeof Head>

export const Close = z.object({ code: z.number().int(), reason: z.string().default('') })
export type Close = z.infer<typeof Close>

/** Agent tìm thấy trên máy. `problem` là lý do chưa dùng được. */
export const FoundAgent = z.object({
  kind: z.string().max(40),
  version: z.string().max(80).nullable(),
  problem: z.enum(['outdated', 'broken']).nullable().default(null),
})
export type FoundAgent = z.infer<typeof FoundAgent>

export const Hello = z.object({
  line: z.number().int(),
  version: z.string().max(40),
  hostname: z.string().max(200),
  platform: z.string().max(40),
  agents: z.array(FoundAgent).max(20),
})
export type Hello = z.infer<typeof Hello>
