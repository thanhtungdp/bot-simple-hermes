import { PendingApproval } from '@simple/contracts'
import { z } from 'zod'
import { defineOperation } from '../../../kernel/operation'
import { findPendingApprovals } from '../approvals.repo'

export const listApprovals = defineOperation({
  name: 'agents.listApprovals',
  summary: 'Các lệnh đang chờ bạn duyệt với tư cách quản trị. Người khác nhận danh sách rỗng',
  kind: 'query',
  input: z.object({}),
  output: z.object({ items: z.array(PendingApproval) }),
  permission: 'chat.read',
  http: { method: 'GET', path: '/v1/approvals' },
  handler: async (ctx) => ({
    items: ctx.principal.permissions.has('approvals.decide')
      ? await findPendingApprovals(ctx.tx)
      : [],
  }),
})
