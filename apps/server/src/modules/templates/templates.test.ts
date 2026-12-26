import type { Base, Table, TemplateInfo } from '@simple/contracts'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createHarness, type Harness } from '../../../test/harness'
import { TEMPLATES } from './library'

let h: Harness
let token: string
beforeAll(async () => {
  h = await createHarness({ RATE_LIMIT_PER_MINUTE: '5000' })
  token = (await h.createUser()).token
})
afterAll(() => h.close())

const ok = async (method: 'GET' | 'POST', url: string, body?: Record<string, unknown>) => {
  const response = await h.call(token, method, url, body)
  if (response.status !== 200) throw new Error(JSON.stringify(response.body))
  return response.body
}

describe('bộ dữ liệu mẫu', () => {
  it.each(TEMPLATES.flatMap(({ id }) => [[id, 'vi'] as const, [id, 'en'] as const]))(
    'dựng đủ bảng, cách xem và ví dụ: %s %s',
    async (id, locale) => {
      const { items } = await ok('GET', `/v1/data-templates?locale=${locale}`)
      const info = items.find((item: TemplateInfo) => item.id === id) as TemplateInfo
      expect(JSON.stringify(info)).not.toContain('|')
      const base = (await ok('POST', `/v1/data-templates/${id}/apply`, { locale })) as Base
      expect(base.name).toBe(info.name)
      expect(base.tables.map(({ name }) => name)).toEqual(info.tables.map(({ name }) => name))
      for (const [index, summary] of base.tables.entries()) {
        const table = (await ok('GET', `/v1/tables/${summary.id}`)) as Table
        const source = TEMPLATES.find((item) => item.id === id)?.tables[index]
        expect(table.views.map(({ type }) => type)).toEqual(info.tables[index]?.views)
        const { items: rows } = await ok('POST', `/v1/tables/${table.id}/query`, {
          format: 'names',
        })
        expect(rows).toHaveLength(source?.rows.length ?? -1)
        for (const field of table.fields) expect(field.formula?.error ?? null).toBeNull()
        expect(JSON.stringify([table, rows])).not.toMatch(/\|(?!")|✓/)
      }
    },
  )

  it('cột công thức tính ngay trên ví dụ: đại lý còn nợ bao nhiêu', async () => {
    const base = (await ok('POST', '/v1/data-templates/trade/apply', { locale: 'vi' })) as Base
    const { items } = await ok('POST', `/v1/tables/${base.tables[0]?.id}/query`, {
      format: 'names',
    })
    const cells = items.map(({ fields }: { fields: Record<string, unknown> }) => [
      fields['Đã mua'],
      fields['Còn nợ'],
      fields['Vượt hạn mức'],
    ])
    expect(cells).toEqual([
      [105_000_000, 60_000_000, false],
      [12_600_000, 12_600_000, false],
      [24_800_000, 0, false],
    ])
  })

  it('không kèm ví dụ khi người dùng chọn vậy, và đặt được tên riêng', async () => {
    const body = { samples: false, name: 'Nhà vườn Tám Lúa' }
    const base = (await ok('POST', '/v1/data-templates/farm/apply', body)) as Base
    expect(base.name).toBe('Nhà vườn Tám Lúa')
    expect(base.tables.reduce((sum, { count }) => sum + count, 0)).toBe(0)
    const missing = await h.call(token, 'POST', '/v1/data-templates/khong-co/apply', {})
    expect(missing.status).toBe(404)
  })
})
