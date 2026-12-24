import { MCP_FORBIDDEN_PERMISSIONS } from '@simple/contracts'
import type { AnyOperation } from './operation'

export interface Registry {
  all: readonly AnyOperation[]
  http: readonly AnyOperation[]
  mcp: ReadonlyMap<string, AnyOperation>
}

/** `chat.sendMessage` thành `chat_send_message`, đúng kiểu tên công cụ MCP. */
export const toolName = (name: string) =>
  name
    .replace(/([a-z0-9])([A-Z])/g, '$1_$2')
    .replaceAll('.', '_')
    .toLowerCase()

/** Kiểm tra mọi khai báo ngay lúc khởi động để lỗi cấu hình không lọt ra lúc chạy. */
export function createRegistry(operations: readonly AnyOperation[]): Registry {
  const names = new Set<string>()
  const routes = new Set<string>()
  const mcp = new Map<string, AnyOperation>()

  for (const op of operations) {
    if (names.has(op.name)) throw new Error(`Trùng tên thao tác: ${op.name}`)
    names.add(op.name)

    if (op.kind === 'query' && op.emits?.length) {
      throw new Error(`${op.name}: thao tác đọc không được phát sự kiện`)
    }

    if (op.http) {
      const route = `${op.http.method} ${op.http.path}`
      if (routes.has(route)) throw new Error(`Trùng đường dẫn: ${route}`)
      routes.add(route)
      for (const [, param = ''] of op.http.path.matchAll(/:(\w+)/g)) {
        if (!(param in op.input.shape)) throw new Error(`${op.name}: input thiếu :${param}`)
      }
    }

    if (op.mcp?.expose) {
      if (op.permission && MCP_FORBIDDEN_PERMISSIONS.has(op.permission)) {
        throw new Error(`${op.name}: quyền ${op.permission} không được mở qua MCP`)
      }
      if (op.secretOutput) throw new Error(`${op.name}: kết quả chứa bí mật, không mở qua MCP`)
      mcp.set(toolName(op.name), op)
    }
  }

  return { all: operations, http: operations.filter((op) => op.http), mcp }
}
