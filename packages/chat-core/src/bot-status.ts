import type { BotMood } from '@simple/brand'
import type { Run } from '@simple/contracts'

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
  return typing && run.status === 'running' ? 'typing' : MOODS[run.status]
}
