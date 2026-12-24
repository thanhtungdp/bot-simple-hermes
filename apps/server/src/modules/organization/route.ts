import { Id, type Organization } from '@simple/contracts'
import type { FastifyInstance } from 'fastify'
import { notFound } from '../../kernel/errors'
import type { Services } from '../../platform/services'
import { readLogo } from './logo'
import { publicInfo } from './public-info'

const APP_NAME = 'Simple'
const BUILT_IN_ICONS = [
  { src: '/icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' },
  { src: '/icons/192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
  { src: '/icons/512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
  { src: '/icons/maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
]

const iconsOf = ({ logo }: Organization) =>
  logo
    ? ['any', 'maskable'].map((purpose) => ({
        src: `/v1/organization/logo/${logo}?icon=true`,
        sizes: '512x512',
        type: 'image/png',
        purpose,
      }))
    : BUILT_IN_ICONS

/** Trang đăng nhập và biểu tượng app cần các đường dẫn này trước khi có phiên đăng nhập. */
export function registerOrganization(app: FastifyInstance, services: Services) {
  app.get('/v1/organization', async (_request, reply) => {
    reply.header('cache-control', 'no-cache')
    return publicInfo(services.db, services.config)
  })

  app.get('/manifest.webmanifest', async (_request, reply) => {
    const organization = await publicInfo(services.db, services.config)
    const name = organization.name || APP_NAME
    return reply
      .header('content-type', 'application/manifest+json')
      .header('cache-control', 'no-cache')
      .send(
        JSON.stringify({
          id: '/',
          name,
          short_name: name.slice(0, 30),
          start_url: '/',
          display: 'standalone',
          lang: 'vi',
          icons: iconsOf(organization),
        }),
      )
  })

  app.get<{ Params: { id: string }; Querystring: { icon?: string } }>(
    '/v1/organization/logo/:id',
    async (request, reply) => {
      const id = Id.safeParse(request.params.id)
      const logo = id.success
        ? await readLogo(services.storage, id.data, request.query.icon === 'true')
        : undefined
      if (!logo) throw notFound('logo')
      return reply
        .header('content-type', 'image/png')
        .header('content-length', logo.size)
        .header('cache-control', 'public, max-age=31536000, immutable')
        .send(logo.body)
    },
  )
}
