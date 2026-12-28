import type { Db } from '@simple/db'
import { mayCarryLabelled } from '../../../platform/sensitivity'
import type { ClaimedDelivery } from './queue'

/** Những phần chữ của sự kiện chat có thể chép lại dữ liệu trong bảng. */
const BLANKS = { text: '', title: '', error: '', files: [], replyTo: null }

/** Sự kiện chat từ nơi có dữ liệu gắn nhãn thì chỉ gửi mã, không gửi chữ. Bên nhận thấy `withheld`. */
export async function withhold(db: Db, event: ClaimedDelivery['event']) {
  const payload = event.payload as Record<string, unknown>
  const { conversationId, agentId } = payload
  if (typeof conversationId !== 'string') return { data: payload }
  // Tin chuyển tiếp mang chữ của người viết ra nó, không phải của người chuyển.
  const sender = (payload.forwardedFrom ??
    payload.sender ??
    (typeof agentId === 'string' ? { kind: 'agent', id: agentId } : undefined)) as
    | { kind: string; id: string | null }
    | undefined
  if (!(await mayCarryLabelled(db, { conversationId, sender }))) return { data: payload }
  const blanks = Object.entries(BLANKS).filter(([key]) => key in payload)
  return { data: { ...payload, ...Object.fromEntries(blanks) }, withheld: true }
}
