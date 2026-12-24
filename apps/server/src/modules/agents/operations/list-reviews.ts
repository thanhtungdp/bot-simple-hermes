import { PendingReview } from '@simple/contracts'
import { z } from 'zod'
import { defineOperation } from '../../../kernel/operation'
import { findPendingReviews } from '../reviews.repo'

export const listReviews = defineOperation({
  name: 'agents.listReviews',
  summary: 'File của bot đang chờ bạn duyệt với tư cách quản trị. Người khác nhận danh sách rỗng',
  kind: 'query',
  input: z.object({}),
  output: z.object({ items: z.array(PendingReview) }),
  permission: 'chat.read',
  http: { method: 'GET', path: '/v1/reviews' },
  handler: async ({ tx, principal }) => ({
    items: principal.permissions.has('approvals.decide') ? await findPendingReviews(tx) : [],
  }),
})
