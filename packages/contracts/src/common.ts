import { z } from 'zod'

export const Id = z.uuid()
export const Timestamp = z.iso.datetime()
export const Ok = z.object({ ok: z.literal(true) })
export const OK: z.infer<typeof Ok> = { ok: true }

export const ERROR_CODES = [
  'bad_request',
  'unauthenticated',
  'forbidden',
  'not_found',
  'conflict',
  'idempotency_mismatch',
  'payload_too_large',
  'rate_limited',
  'maintenance',
  'internal',
] as const

export const ErrorCode = z.enum(ERROR_CODES)
export type ErrorCode = z.infer<typeof ErrorCode>

export const ErrorResponse = z.object({
  error: z.object({
    code: ErrorCode,
    message: z.string(),
    traceId: z.string(),
    issues: z.array(z.object({ path: z.string(), message: z.string() })).optional(),
  }),
})
export type ErrorResponse = z.infer<typeof ErrorResponse>
