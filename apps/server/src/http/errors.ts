import type { ErrorCode, ErrorResponse } from '@simple/contracts'
import type { FastifyError, FastifyInstance } from 'fastify'
import { AppError } from '../kernel/errors'

function fromFastify(error: FastifyError): AppError | undefined {
  const codes: Record<number, ErrorCode> = {
    400: 'bad_request',
    413: 'payload_too_large',
    415: 'bad_request',
    429: 'rate_limited',
  }
  const code = codes[error.statusCode ?? 500]
  return code && new AppError(code, error.message)
}

export function registerErrors(app: FastifyInstance) {
  app.setErrorHandler((error: FastifyError | AppError, request, reply) => {
    const known = error instanceof AppError ? error : fromFastify(error)
    if (!known) request.log.error({ err: error }, 'Lỗi chưa xử lý')
    const body: ErrorResponse = {
      error: {
        code: known?.code ?? 'internal',
        message: known?.message ?? 'Hệ thống gặp lỗi',
        traceId: request.id,
        ...(known?.issues ? { issues: known.issues } : {}),
      },
    }
    return reply.status(known?.status ?? 500).send(body)
  })
  app.setNotFoundHandler(() => {
    throw new AppError('not_found', 'Đường dẫn không tồn tại')
  })
}
