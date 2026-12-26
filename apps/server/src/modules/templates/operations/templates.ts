import { Base, TemplateInfo } from '@simple/contracts'
import { z } from 'zod'
import { notFound } from '../../../kernel/errors'
import { defineOperation } from '../../../kernel/operation'
import { showBase } from '../../tables'
import { build, inLocale } from '../build'
import { TEMPLATES } from '../library'

const Locale = z.enum(['vi', 'en']).default('vi').describe('Ngôn ngữ của tên bảng, cột và ví dụ')

export const listTemplates = defineOperation({
  name: 'templates.list',
  summary: 'Các bộ dữ liệu mẫu theo ngành, kèm tên các bảng',
  kind: 'query',
  input: z.object({ locale: Locale }),
  output: z.object({ items: z.array(TemplateInfo) }),
  permission: 'data.read',
  http: { method: 'GET', path: '/v1/data-templates' },
  mcp: { expose: true },
  handler: async (_, { locale }) => {
    const say = inLocale(locale)
    return {
      items: TEMPLATES.map(({ id, name, description, look, tables }) => ({
        id,
        name: say(name),
        description: say(description),
        look,
        tables: tables.map((table) => ({
          name: say(table.name),
          views: ['grid' as const, ...(table.views ?? []).map(({ type }) => type)],
        })),
      })),
    }
  },
})

export const applyTemplate = defineOperation({
  name: 'templates.apply',
  summary: 'Tạo bộ dữ liệu mới từ một mẫu: đủ bảng, liên kết, cách xem và vài dòng ví dụ',
  kind: 'mutation',
  input: z.object({
    id: z.string().max(40).describe('Mã mẫu, lấy từ templates.list'),
    name: z.string().trim().min(1).max(80).optional().describe('Bỏ trống thì dùng tên mẫu'),
    locale: Locale,
    samples: z.boolean().default(true).describe('Kèm các dòng ví dụ'),
  }),
  output: Base,
  permission: 'data.build',
  http: { method: 'POST', path: '/v1/data-templates/:id/apply' },
  mcp: { expose: true },
  emits: ['table.changed', 'records.changed'],
  handler: async (ctx, { id, name, locale, samples }) => {
    const template = TEMPLATES.find((item) => item.id === id)
    if (!template) throw notFound('bộ mẫu')
    const baseId = await build(ctx, template, { name, locale, samples })
    return showBase(ctx.tx, ctx.principal, baseId)
  },
})
