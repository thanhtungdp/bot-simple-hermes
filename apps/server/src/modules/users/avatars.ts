import { Id } from '@simple/contracts'
import type { FastifyInstance } from 'fastify'
import { requirePrincipal } from '../../http/auth'
import { notFound } from '../../kernel/errors'
import { readAvatar } from '../../platform/avatars'
import type { Services } from '../../platform/services'

/** Ảnh là nội dung thô nên không khai báo được bằng `defineOperation`. */
export function registerAvatars(app: FastifyInstance, { storage }: Services) {
  app.get<{ Params: { id: string } }>('/v1/avatars/:id', async (request, reply) => {
    requirePrincipal(request)
    const id = Id.safeParse(request.params.id)
    const image = id.success ? await readAvatar(storage, id.data) : undefined
    if (!image) throw notFound('ảnh đại diện')
    return reply
      .header('content-type', 'image/webp')
      .header('content-length', image.size)
      .header('cache-control', 'private, max-age=31536000, immutable')
      .send(image.body)
  })
}
