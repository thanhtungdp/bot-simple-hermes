import type { Readable } from 'node:stream'
import { FileInfo } from '@simple/contracts'
import type { FastifyInstance, FastifyRequest } from 'fastify'
import { requirePrincipal } from '../../http/auth'
import { AppError, notFound } from '../../kernel/errors'
import { type CallMeta, execute } from '../../kernel/execute'
import type { Services } from '../../platform/services'
import { fileKey, previewKey, storeFile } from './file-store'
import { getFile } from './operations/get-file'
import { reserveFile, reserveTableFile } from './operations/reserve-file'

const MIME = /^[\w.+-]+\/[\w.+-]+$/
/** Các loại trình duyệt mở được mà không chạy mã bên trong. Loại khác chỉ cho tải về. */
const INLINE = /^(image\/(png|jpeg|gif|webp|avif|bmp)|(audio|video)\/[\w.+-]+|application\/pdf)$/

const metaOf = (request: FastifyRequest): CallMeta => {
  const principal = requirePrincipal(request)
  return {
    principal,
    source: principal.kind === 'apiKey' ? 'api' : 'app',
    traceId: request.id,
    log: request.log as never,
  }
}

const disposition = (kind: 'inline' | 'attachment', name: string) =>
  `${kind}; filename="${name.replace(/[^\x20-\x7e]|["\\%]/g, '_')}"; filename*=UTF-8''${encodeURIComponent(name).replace(/['()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`)}`

export async function registerFiles(parent: FastifyInstance, services: Services) {
  // Nội dung file đi thẳng vào kho theo dòng chảy, không nằm hết trong bộ nhớ.
  await parent.register(async (app) => {
    app.removeAllContentTypeParsers()
    app.addContentTypeParser('*', (_request, payload, done) => done(null, payload))

    const options = { bodyLimit: services.config.MAX_FILE_MB * 1024 * 1024 + 1 }
    const receive = async (
      request: FastifyRequest,
      operation: typeof reserveFile | typeof reserveTableFile,
    ): Promise<FileInfo> => {
      const declared = (request.headers['content-type'] ?? '').split(';')[0]?.trim() ?? ''
      const mime = MIME.test(declared) ? declared.toLowerCase() : 'application/octet-stream'
      const size = Number(request.headers['content-length'])
      if (!Number.isInteger(size)) throw new AppError('bad_request', 'Thiếu Content-Length')
      const input = { ...(request.params as object), ...(request.query as object), mime, size }
      const { id } = (await execute(services, operation, input, metaOf(request))) as { id: string }
      const body = request.body as Readable
      return FileInfo.parse(
        await storeFile(services, { id, mime, size }, body, request.log as never),
      )
    }
    app.post('/v1/conversations/:conversationId/files', options, (request) =>
      receive(request, reserveFile),
    )
    app.post('/v1/tables/:tableId/files', options, (request) => receive(request, reserveTableFile))
  })

  parent.get<{ Params: { id: string }; Querystring: { preview?: string; download?: string } }>(
    '/v1/files/:id/content',
    async (request, reply) => {
      const input = { id: request.params.id }
      const file = FileInfo.parse(await execute(services, getFile, input, metaOf(request)))
      const preview = request.query.preview === 'true' && file.hasPreview
      const mime = preview ? 'image/webp' : file.mime
      const range = preview ? undefined : request.headers.range
      const key = preview ? previewKey(file.id) : fileKey(file.id)
      const object = await services.storage.get(key, range)
      if (!object) throw notFound('nội dung file')
      const inline = request.query.download !== 'true' && INLINE.test(mime)
      if (object.contentRange) reply.status(206).header('content-range', object.contentRange)
      return reply
        .header('content-type', mime)
        .header('content-length', object.size)
        .header('content-disposition', disposition(inline ? 'inline' : 'attachment', file.name))
        .header('accept-ranges', 'bytes')
        .header('cache-control', 'private, max-age=31536000, immutable')
        .header('content-security-policy', "default-src 'none'; sandbox")
        .send(object.body)
    },
  )
}
