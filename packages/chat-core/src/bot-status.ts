import type { BotMood } from '@simple/brand'
import type { Run } from '@simple/contracts'
import type { MessageKey } from '@simple/i18n'

const MOODS: Record<Run['status'], BotMood> = {
  queued: 'working',
  running: 'working',
  waiting: 'ask',
  completed: 'done',
  failed: 'idle',
  stopped: 'idle',
}

export const moodOf = (run: Run | undefined, typing = false): BotMood => {
  if (!run) return 'idle'
  if (run.machineOff) return 'sleep'
  return typing && run.status === 'running' ? 'typing' : MOODS[run.status]
}

/** Tên trạng thái của một lượt. Máy chạy bot đang tắt thì nói rõ, để người dùng không tưởng bot chậm. */
export const runLabel = (run: Pick<Run, 'status' | 'machineOff'>): MessageKey =>
  run.machineOff ? 'run.machineOff' : `run.${run.status}`

/** Bot đang bận với lượt này. Máy đang tắt thì không, nên không hiện dấu đang gõ. */
export const isWorking = (run: Pick<Run, 'status' | 'machineOff'>) =>
  run.status === 'running' || (run.status === 'queued' && !run.machineOff)
