import { OK, Ok, SystemSettings } from '@simple/contracts'
import { defineOperation } from '../../../kernel/operation'
import { readSetting, writeSetting } from '../../../platform/settings'

export const saveSystemSettings = defineOperation({
  name: 'system.saveSettings',
  summary:
    'Bật tắt sao lưu mỗi đêm, tự kiểm tra bản mới, và nội dung tin trên thông báo điện thoại',
  kind: 'mutation',
  input: SystemSettings.partial(),
  output: Ok,
  permission: 'system.manage',
  http: { method: 'PATCH', path: '/v1/system' },
  handler: async (ctx, change) => {
    await writeSetting(ctx.tx, 'system', { ...(await readSetting(ctx.tx, 'system')), ...change })
    return OK
  },
})
