import type { FastifyRequest } from 'fastify'
import type { CallMeta } from '../kernel/execute'
import { requirePrincipal } from './auth'

/** Cho các đường dẫn mang nội dung thô, không đi qua `registerRest`. */
export const metaOf = (request: FastifyRequest): CallMeta => {
  const principal = requirePrincipal(request)
  return {
    principal,
    source: principal.kind === 'apiKey' ? 'api' : 'app',
    traceId: request.id,
    log: request.log as never,
  }
}

/** Tên file có dấu vẫn giữ nguyên khi tải về. */
export const disposition = (kind: 'inline' | 'attachment', name: string) =>
  `${kind}; filename="${name.replace(/[^\x20-\x7e]|["\\%]/g, '_')}"; filename*=UTF-8''${encodeURIComponent(name).replace(/['()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`)}`
