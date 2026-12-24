import type { AgentScreen, ScreenInstallResult } from '@simple/agent-core'
import { z } from 'zod'
import { HermesEvent } from './events'
import { profileOf } from './screen-status'
import { openSocket } from './socket'

/** Hermes tự dừng sau 15 phút, chờ thêm một chút để nhận được kết quả. */
const LONGEST_MS = 16 * 60_000

const Started = z.looseObject({ profile_key: z.string() })
const Line = z.looseObject({ profile_key: z.string(), line: z.string() })
const Done = z.looseObject({ profile_key: z.string(), code: z.number() })

const RESULTS: Record<number, ScreenInstallResult> = {
  0: 'done',
  // Hermes hỏi mật khẩu sudo và `socket.ts` đã từ chối.
  [-1]: 'needsPassword',
  [-2]: 'needsRoot',
}

export const install: AgentScreen['install'] = async (endpoint, { onLine, onDone }) => {
  const socket = await openSocket(endpoint)
  const abort = new AbortController()
  const follow = async (key: string): Promise<ScreenInstallResult> => {
    for await (const raw of socket.events(abort.signal)) {
      const event = HermesEvent.safeParse(raw).data
      if (event?.type === 'display.install.log') {
        const log = Line.safeParse(event.payload).data
        if (log?.profile_key === key && log.line.trim()) onLine(log.line.trim())
      }
      if (event?.type === 'display.install.done') {
        const end = Done.safeParse(event.payload).data
        if (end?.profile_key === key) return RESULTS[end.code] ?? 'failed'
      }
    }
    return 'lost'
  }
  try {
    const { profile_key } = await socket.call('display.install', profileOf(endpoint), Started)
    const timer = setTimeout(() => abort.abort(), LONGEST_MS)
    void follow(profile_key)
      .catch((): ScreenInstallResult => 'lost')
      .then((result) => {
        clearTimeout(timer)
        socket.close()
        onDone(result)
      })
  } catch (error) {
    socket.close()
    throw error
  }
}
