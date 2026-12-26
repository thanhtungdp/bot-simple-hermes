import { Base, Id, Table } from '@simple/contracts'
import { z } from 'zod'
import { defineOperation } from '../../../kernel/operation'
import { reachableBases } from '../access'
import { describeBases, describeTable } from '../describe'

export const listBases = defineOperation({
  name: 'bases.list',
  summary: 'Các bộ dữ liệu bạn xem được, kèm bảng bên trong. Gọi đầu tiên để biết mã bảng',
  kind: 'query',
  input: z.object({}),
  output: z.object({ items: z.array(Base) }),
  permission: 'data.read',
  http: { method: 'GET', path: '/v1/bases' },
  mcp: { expose: true },
  handler: async ({ tx, principal }) => ({
    items: await describeBases(tx, await reachableBases(tx, principal)),
  }),
})

export const getTable = defineOperation({
  name: 'tables.get',
  summary: 'Các cột, lựa chọn và cách xem của một bảng. Nên gọi trước khi lọc hoặc ghi dòng',
  kind: 'query',
  input: z.object({ id: Id }),
  output: Table,
  permission: 'data.read',
  http: { method: 'GET', path: '/v1/tables/:id' },
  mcp: { expose: true },
  handler: ({ tx, principal }, { id }) => describeTable(tx, principal, id),
})
