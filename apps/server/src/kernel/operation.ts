import type { EventPayload, EventType, Permission } from '@simple/contracts'
import type { Tx } from '@simple/db'
import type { z } from 'zod'
import type { Logger } from '../platform/logger'
import type { Services } from '../platform/services'
import type { Principal } from './principal'

export interface OperationContext {
  tx: Tx
  principal: Principal
  /** Người mà lời gọi đại diện. Ném lỗi nếu lời gọi không đại diện cho ai. */
  userId: string
  traceId: string
  log: Logger
  services: Services
  emit: <T extends EventType>(type: T, payload: EventPayload<T>) => Promise<string>
}

export interface HttpBinding {
  method: 'GET' | 'POST' | 'PATCH' | 'DELETE'
  /** Tham số đường dẫn viết dạng `:id` và phải trùng tên trường trong `input`. */
  path: `/v1/${string}`
}

export interface Operation<I extends z.ZodObject = z.ZodObject, O extends z.ZodType = z.ZodType> {
  name: `${string}.${string}`
  summary: string
  kind: 'query' | 'mutation'
  input: I
  output: O
  /** `null` nghĩa là chỉ cần đăng nhập. */
  permission: Permission | null
  /** Bỏ trống nghĩa là thao tác nội bộ, không gọi được từ ngoài. */
  http?: HttpBinding
  mcp?: { expose: boolean }
  emits?: readonly EventType[]
  /** Kết quả chứa bí mật chỉ hiện một lần nên không được lưu lại để phát lại. */
  secretOutput?: boolean
  handler: (ctx: OperationContext, input: z.output<I>) => Promise<z.input<O>>
}

export function defineOperation<I extends z.ZodObject, O extends z.ZodType>(
  operation: Operation<I, O>,
): Operation<I, O> {
  return operation
}

// biome-ignore lint/suspicious/noExplicitAny: danh sách chứa thao tác có kiểu vào ra khác nhau
export type AnyOperation = Operation<any, any>
