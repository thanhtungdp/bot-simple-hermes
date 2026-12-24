import type { AgentEndpoint, AgentScreen } from '@simple/agent-core'
import type { ScreenInstall } from '@simple/contracts'

const IDLE: ScreenInstall = { state: 'idle', line: null }

/** Việc cài chạy vài phút trên Hermes. Khởi động lại Simple thì chỉ mất phần theo dõi. */
const installs = new Map<string, ScreenInstall>()

/** Các bot chung máy chủ và profile dùng chung một màn hình. */
const keyOf = (serverId: string, { profile }: AgentEndpoint) => `${serverId}:${profile ?? ''}`

export const progressOf = (serverId: string, endpoint: AgentEndpoint) =>
  installs.get(keyOf(serverId, endpoint)) ?? IDLE

export async function startInstall(
  serverId: string,
  endpoint: AgentEndpoint,
  screen: Pick<AgentScreen, 'install'>,
) {
  const key = keyOf(serverId, endpoint)
  const before = progressOf(serverId, endpoint)
  if (before.state === 'running') return
  const keep = (change: Partial<ScreenInstall>) =>
    installs.set(key, { ...progressOf(serverId, endpoint), ...change })
  installs.set(key, { state: 'running', line: null })
  try {
    await screen.install(endpoint, {
      onLine: (line) => keep({ line }),
      onDone: (state) => keep({ state }),
    })
  } catch (error) {
    installs.set(key, before)
    throw error
  }
}
