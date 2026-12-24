import { Id } from '@simple/contracts'
import type { FastifyInstance } from 'fastify'
import { requirePrincipal } from '../../http/auth'
import { notFound } from '../../kernel/errors'
import { putImage, redraw } from '../../platform/images'
import type { Services } from '../../platform/services'
import type { Storage } from '../../platform/storage'

const AVATAR_PX = 256
const FOLDER = 'avatars'

export async function saveAvatar(storage: Storage, base64: string): Promise<string> {
  const data = await redraw(base64, (image) =>
    image.resize(AVATAR_PX, AVATAR_PX, { fit: 'cover' }).webp({ quality: 82 }),
  )
  return putImage(storage, FOLDER, data, 'image/webp')
}

export const deleteAvatar = (storage: Storage, id: string) => storage.delete(`${FOLDER}/${id}`)

/** Ảnh là nội dung thô nên không khai báo được bằng `defineOperation`. */
export function registerAvatars(app: FastifyInstance, { storage }: Services) {
  app.get<{ Params: { id: string } }>('/v1/avatars/:id', async (request, reply) => {
    requirePrincipal(request)
    const id = Id.safeParse(request.params.id)
    const image = id.success ? await storage.get(`${FOLDER}/${id.data}`) : undefined
    if (!image) throw notFound('ảnh đại diện')
    return reply
      .header('content-type', 'image/webp')
      .header('content-length', image.size)
      .header('cache-control', 'private, max-age=31536000, immutable')
      .send(image.body)
  })
}
