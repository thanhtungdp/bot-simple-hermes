import type { FastifyInstance } from 'fastify'
import { AppError } from '../../kernel/errors'
import type { Services } from '../../platform/services'
import { isRestoring } from './state-files'

const RECHECK_MS = 1_000

/** Trong lúc khôi phục, không ai được đọc hay ghi dữ liệu. App tự nối lại khi xong. */
export function registerMaintenanceGate(app: FastifyInstance, { config }: Services) {
  let closed = false
  let checkedAt = 0
  app.addHook('onRequest', async (request) => {
    if (request.url.startsWith('/health')) return
    if (Date.now() - checkedAt > RECHECK_MS) {
      checkedAt = Date.now()
      closed = await isRestoring(config)
    }
    if (closed) throw new AppError('maintenance', 'Đang khôi phục dữ liệu, chờ vài phút nhé')
  })
}
