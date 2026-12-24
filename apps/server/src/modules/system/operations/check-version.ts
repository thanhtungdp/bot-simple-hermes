import { OK, Ok } from '@simple/contracts'
import { z } from 'zod'
import { AppError } from '../../../kernel/errors'
import { defineOperation } from '../../../kernel/operation'
import { checkLatestVersion } from '../updates'

export const checkVersion = defineOperation({
  name: 'system.checkVersion',
  summary: 'Hỏi kho mã xem đã có bản mới chưa',
  kind: 'mutation',
  input: z.object({}),
  output: Ok,
  permission: 'system.manage',
  http: { method: 'POST', path: '/v1/system/check-version' },
  handler: async ({ services, log }) => {
    if (await checkLatestVersion(services, log)) return OK
    throw new AppError('bad_request', 'Chưa hỏi được bản mới. Máy chủ cần ra được Internet')
  },
})
