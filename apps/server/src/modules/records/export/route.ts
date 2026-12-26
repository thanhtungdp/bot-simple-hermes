import { PassThrough } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import { RecordExport } from '@simple/contracts'
import { sql } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import { disposition, metaOf } from '../../../http/raw'
import { AppError } from '../../../kernel/errors'
import { execute } from '../../../kernel/execute'
import { enterRowScope } from '../../../platform/row-scope'
import type { Services } from '../../../platform/services'
import { exportRecords } from '../operations/export'
import { csv } from './csv'
import { planExport, readAll } from './rows'
import { xlsx } from './xlsx'

/** Mỗi lần xuất giữ một kết nối PostgreSQL khá lâu, nên không để chúng chiếm hết. */
const AT_ONCE = 4
/** Mạng quá chậm hoặc máy nhận treo thì cũng phải trả kết nối lại. */
const MAX_TIME = 30 * 60_000
const MIMES = {
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  csv: 'text/csv; charset=utf-8',
}

function readQuery(text: string | undefined): object {
  try {
    const value: unknown = JSON.parse(text ?? '{}')
    if (typeof value === 'object' && value && !Array.isArray(value)) return value
  } catch {}
  throw new AppError('bad_request', 'query phải là một đối tượng JSON')
}

export function registerExports(app: FastifyInstance, services: Services) {
  let running = 0

  app.get<{ Params: { tableId: string }; Querystring: { as?: string; query?: string } }>(
    '/v1/tables/:tableId/export',
    // Hỏi HEAD thì không ai đọc nội dung, luồng gửi sẽ chờ mãi.
    { exposeHeadRoute: false },
    async (request, reply) => {
      const meta = metaOf(request)
      const { tableId } = request.params
      const raw = { ...readQuery(request.query.query), as: request.query.as, tableId }
      const { name } = (await execute(services, exportRecords, raw, meta)) as { name: string }
      const input = RecordExport.parse(raw)
      if (running >= AT_ONCE) {
        throw new AppError('rate_limited', 'Đang có nhiều người xuất file, hãy thử lại sau ít phút')
      }
      running += 1
      const out = new PassThrough()
      const send = services.db.transaction(
        async (tx) => {
          // Sắp xếp cả bảng triệu dòng có thể lâu hơn mức cho phép của một câu lệnh thường.
          await tx.execute(sql`set local statement_timeout = '10min'`)
          await enterRowScope(tx, meta.principal)
          const plan = await planExport(tx, meta.principal, input)
          const rows = readAll(tx, meta.principal, plan)
          await pipeline(
            input.as === 'csv' ? csv(plan.fields, rows) : xlsx(name, plan.fields, rows),
            out,
            { signal: AbortSignal.timeout(MAX_TIME) },
          )
        },
        { accessMode: 'read only', isolationLevel: 'repeatable read' },
      )
      send
        .catch((error) => {
          // Người dùng bấm hủy giữa chừng cũng rơi vào đây.
          request.log.warn({ err: error, tableId }, 'Xuất file dở dang')
          out.destroy(error)
        })
        .finally(() => {
          running -= 1
        })
      const day = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' }).format()
      return reply
        .header('content-type', MIMES[input.as])
        .header('content-disposition', disposition('attachment', `${name} ${day}.${input.as}`))
        .header('cache-control', 'no-store')
        .send(out)
    },
  )
}
