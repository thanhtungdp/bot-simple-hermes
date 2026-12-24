import { type AgentAdapter, type AgentEndpoint, AgentError } from '@simple/agent-core'
import { hermesAdapter } from '@simple/agent-hermes'
import type { AgentServer } from '@simple/contracts'
import type { agentServers } from '@simple/db'
import { AppError } from '../../kernel/errors'
import type { SecretBox } from '../../platform/crypto'

/** Thêm loại máy chủ bot mới thì đăng ký adapter ở đây. */
const ADAPTERS: Record<AgentServer['kind'], AgentAdapter> = { hermes: hermesAdapter }

export const adapterFor = (kind: AgentServer['kind']) => ADAPTERS[kind]

export const endpointOf = (
  server: Pick<typeof agentServers.$inferSelect, 'baseUrl' | 'apiKey'>,
  profile: string | null,
  secrets: SecretBox,
): AgentEndpoint => ({ baseUrl: server.baseUrl, apiKey: secrets.open(server.apiKey), profile })

/** Thử nối trước khi lưu, để lỗi địa chỉ hay sai khóa hiện ra ngay tại màn hình nhập. */
export async function checkEndpoint(kind: AgentServer['kind'], endpoint: AgentEndpoint) {
  try {
    return await adapterFor(kind).check(endpoint)
  } catch (error) {
    if (!(error instanceof AgentError)) throw error
    const message =
      error.code === 'unauthorized' ? 'Máy chủ bot từ chối khóa API này' : error.message
    throw new AppError('bad_request', message)
  }
}
