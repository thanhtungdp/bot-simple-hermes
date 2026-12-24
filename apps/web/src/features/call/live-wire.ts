import type { LiveCall } from '@simple/contracts'

type Dialect = LiveCall['dialect']
type Json = Record<string, unknown>

export type LiveEvent =
  | { type: 'started' }
  | { type: 'mine' | 'bot'; text: string }
  /** Giọng nói nhờ bot làm việc. Lời nhờ nằm trong những gì người dùng vừa nói. */
  | { type: 'task'; id: string }
  | { type: 'closed' }
  | { type: 'error'; message: string }

const isJson = (value: unknown): value is Json => typeof value === 'object' && value !== null
const textOf = (value: unknown) => (typeof value === 'string' ? value : '')

/** Hai kiểu tài khoản dùng hai bộ tên sự kiện. Tên không trùng nhau nên đọc chung được. */
export function readLive(data: string): LiveEvent | null {
  let event: unknown
  try {
    event = JSON.parse(data)
  } catch {
    return null
  }
  if (!isJson(event)) return null
  const item = isJson(event.item) ? event.item : {}
  const type = textOf(event.type)
  if (type === 'session.started' || type === 'session.created') return { type: 'started' }
  if (type === 'session.closed') return { type: 'closed' }
  if (type === 'session.input_transcript.delta') return { type: 'mine', text: textOf(event.delta) }
  if (type === 'session.output_transcript.delta') return { type: 'bot', text: textOf(event.delta) }
  if (type === 'input_transcript.added') return { type: 'mine', text: textOf(item.text) }
  if (type === 'output_transcript.added') return { type: 'bot', text: textOf(item.text) }
  if (type === 'session.delegation.created' && isJson(event.delegation)) {
    return { type: 'task', id: textOf(event.delegation.id) }
  }
  if (type === 'delegation.created' && item.target === 'client') {
    return { type: 'task', id: textOf(item.id) }
  }
  if (type === 'error') {
    return { type: 'error', message: textOf(isJson(event.error) ? event.error.message : '') }
  }
  return null
}

const STANDARD_CHARS = 1_400
const FRAMELESS_BYTES = 500
const bytes = (text: string) => new TextEncoder().encode(text).length

/** Cắt theo từ, không vượt giới hạn mỗi lần gửi. */
export function pieces(text: string, dialect: Dialect): string[] {
  const fits = (piece: string) =>
    dialect === 'standard' ? piece.length <= STANDARD_CHARS : bytes(piece) <= FRAMELESS_BYTES
  const result: string[] = []
  let current = ''
  for (const word of text.split(/(?<=\s)/)) {
    if (current && !fits(current + word)) {
      result.push(current)
      current = ''
    }
    current += word
  }
  return current.trim() ? [...result, current] : result
}

/** Đưa câu trả lời của bot cho giọng nói đọc lên. */
export const sayLive = (dialect: Dialect, taskId: string, text: string): Json[] =>
  pieces(text, dialect).map((piece) =>
    dialect === 'standard'
      ? {
          type: 'session.commentary.append',
          event_id: crypto.randomUUID(),
          delegation_id: taskId,
          content: piece,
        }
      : {
          type: 'delegation.context.append',
          delegation_item_id: taskId,
          channel: 'speakable',
          content: [{ type: 'input_text', text: piece }],
        },
  )

export const muteLive = (dialect: Dialect, muted: boolean): Json => {
  if (dialect === 'standard') return { type: `session.input_audio.${muted ? 'mute' : 'unmute'}` }
  return { type: `input_audio.${muted ? 'pause' : 'resume'}` }
}
