import { Id, OK, Ok } from '@simple/contracts'
import { z } from 'zod'
import { defineOperation } from '../../../kernel/operation'
import { getScreenAgent } from '../screens.repo'

const input = z.object({ id: Id })
const permission = 'agents.manage' as const

/** Ba thao tác nội bộ: kiểm tra quyền và ghi nhật ký. Việc điều khiển đi qua kết nối xem đang mở. */
export const watchScreen = defineOperation({
  name: 'screens.watch',
  summary: 'Mở màn hình của bot để xem',
  kind: 'mutation',
  input,
  output: Ok,
  permission,
  handler: async ({ tx }, { id }) => {
    await getScreenAgent(tx, id)
    return OK
  },
})

export const takeScreen = defineOperation({
  name: 'screens.take',
  summary: 'Người dùng cầm chuột và bàn phím của bot',
  kind: 'mutation',
  input,
  output: Ok,
  permission,
  handler: async () => OK,
})

export const handBackScreen = defineOperation({
  name: 'screens.handBack',
  summary: 'Trả chuột và bàn phím lại cho bot',
  kind: 'mutation',
  input,
  output: Ok,
  permission,
  handler: async () => OK,
})
