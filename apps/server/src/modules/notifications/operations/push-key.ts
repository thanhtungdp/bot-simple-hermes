import { z } from 'zod'
import { defineOperation } from '../../../kernel/operation'
import { vapidDetails } from '../vapid'

export const pushKey = defineOperation({
  name: 'notifications.key',
  summary: 'Khóa công khai mà trình duyệt cần để đăng ký nhận thông báo',
  kind: 'query',
  input: z.object({}),
  output: z.object({ publicKey: z.string() }),
  permission: null,
  http: { method: 'GET', path: '/v1/push/key' },
  handler: async ({ services }) => ({ publicKey: vapidDetails(services.config).publicKey }),
})
