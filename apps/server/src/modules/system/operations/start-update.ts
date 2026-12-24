import { OK, Ok } from '@simple/contracts'
import { z } from 'zod'
import { AppError } from '../../../kernel/errors'
import { defineOperation } from '../../../kernel/operation'
import { canUpdate, readUpdate, requestUpdate } from '../state-files'
import { assertIdle } from '../tasks'

export const startUpdate = defineOperation({
  name: 'system.startUpdate',
  summary: 'Nhờ máy chủ sao lưu rồi cập nhật lên bản mới nhất. Lỗi thì tự quay về bản cũ',
  kind: 'mutation',
  input: z.object({}),
  output: Ok,
  permission: 'system.manage',
  http: { method: 'POST', path: '/v1/system/update' },
  handler: async ({ services: { config } }) => {
    if (!(await canUpdate(config))) {
      throw new AppError('conflict', 'Máy chủ chưa bật tự cập nhật. Hãy chạy lại lệnh cài một lần')
    }
    await assertIdle(config)
    if ((await readUpdate(config))?.state === 'running') {
      throw new AppError('conflict', 'Đang cập nhật rồi')
    }
    await requestUpdate(config)
    return OK
  },
})
