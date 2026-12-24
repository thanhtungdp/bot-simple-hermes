import { InlineImage, Organization } from '@simple/contracts'
import { z } from 'zod'
import { defineOperation } from '../../../kernel/operation'
import { readSetting, writeSetting } from '../../../platform/settings'
import { deleteLogo, saveLogo } from '../logo'
import { publicInfo } from '../public-info'

export const updateOrganization = defineOperation({
  name: 'organization.update',
  summary: 'Đổi tên và logo của tổ chức. Gửi logo là null để quay về logo Simple',
  kind: 'mutation',
  input: z.object({
    name: z.string().trim().max(80).optional(),
    logo: InlineImage.nullable().optional(),
  }),
  output: Organization,
  permission: 'system.manage',
  http: { method: 'PATCH', path: '/v1/organization' },
  handler: async (ctx, { name, logo }) => {
    const { storage } = ctx.services
    const current = await readSetting(ctx.tx, 'organization')
    const next = {
      name: name ?? current.name,
      logo: logo ? await saveLogo(storage, logo) : logo === null ? null : current.logo,
    }
    await writeSetting(ctx.tx, 'organization', next)
    if (current.logo && current.logo !== next.logo) await deleteLogo(storage, current.logo)
    return publicInfo(ctx.tx, ctx.services.config)
  },
})
