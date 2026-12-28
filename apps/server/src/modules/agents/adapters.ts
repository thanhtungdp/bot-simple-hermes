import {
  type AgentAdapter,
  type AgentEndpoint,
  AgentError,
  type AgentLogin,
  LOCAL_CREDENTIAL,
} from '@simple/agent-core'
import { hermesAdapter, hermesApiAdapter } from '@simple/agent-hermes'
import type { AgentServerKind } from '@simple/contracts'
import { agentServers } from '@simple/db'
import { eq } from 'drizzle-orm'
import { AppError } from '../../kernel/errors'
import type { OperationContext } from '../../kernel/operation'
import type { Services } from '../../platform/services'
import { lineAddress } from '../machines'
import { getAgent, getServer } from './agents.repo'

/** Thêm loại máy chủ bot mới thì đăng ký adapter ở đây. */
const ADAPTERS: Record<AgentServerKind, AgentAdapter> = {
  hermes: hermesAdapter,
  'hermes-api': hermesApiAdapter,
}

export const adapterFor = (kind: AgentServerKind) => ADAPTERS[kind]

export const endpointOf = (
  server: typeof agentServers.$inferSelect,
  profile: string | null,
  { db, config, secrets }: Pick<Services, 'db' | 'config' | 'secrets'>,
): AgentEndpoint => ({
  baseUrl:
    server.machineId && server.kind === 'hermes'
      ? lineAddress({ config, secrets }, server.machineId, server.kind)
      : server.baseUrl,
  profile,
  credential: server.machineId ? LOCAL_CREDENTIAL : secrets.open(server.credential),
  saveCredential: async (credential) => {
    await db
      .update(agentServers)
      .set({ credential: secrets.seal(credential) })
      .where(eq(agentServers.id, server.id))
  },
})

/** Lỗi do địa chỉ hay thông tin đăng nhập phải hiện ra ngay tại màn hình nhập. */
export async function explain<T>(task: () => Promise<T>): Promise<T> {
  try {
    return await task()
  } catch (error) {
    if (error instanceof AgentError) throw new AppError('bad_request', error.message)
    throw error
  }
}

/** Đăng nhập rồi thử nối. Trả về thứ cần lưu và các bot có sẵn. */
export const signInServer = (kind: AgentServerKind, baseUrl: string, login: AgentLogin) =>
  explain(async () => {
    const endpoint: AgentEndpoint = {
      baseUrl,
      profile: null,
      credential: await adapterFor(kind).login(baseUrl, login),
      saveCredential: async () => {},
    }
    const { profiles } = await adapterFor(kind).check(endpoint)
    return { profiles, credential: endpoint.credential }
  })

export const checkServer = (kind: AgentServerKind, endpoint: AgentEndpoint) =>
  explain(() => adapterFor(kind).check(endpoint))

/** Bot có màn hình riêng thì trả về đường nối tới nó. */
export async function screenOf(services: Services, agentId: string) {
  const { serverId, profile } = await getAgent(services.db, agentId)
  const server = await getServer(services.db, serverId)
  const { screen } = adapterFor(server.kind)
  if (!screen) {
    throw new AppError('bad_request', 'Xem màn hình cần nối Hermes bằng tài khoản dashboard')
  }
  return { screen, serverId, endpoint: endpointOf(server, profile, services) }
}

/** Máy chủ này có cho Simple tạo và sửa profile hay không. */
export function profilesOf(kind: AgentServerKind) {
  const { profiles } = adapterFor(kind)
  if (!profiles) {
    throw new AppError('bad_request', 'Tạo profile cần nối Hermes bằng tài khoản dashboard')
  }
  return profiles
}

/** `tools` trống khi máy chủ này không cho Simple cài công cụ từ xa. */
export async function toolsOf({ tx, services }: OperationContext, agentId: string) {
  const { serverId, profile } = await getAgent(tx, agentId)
  const server = await getServer(tx, serverId)
  return { tools: adapterFor(server.kind).tools, endpoint: endpointOf(server, profile, services) }
}

export async function skillsOf({ tx, services }: OperationContext, agentId: string) {
  const { serverId, profile } = await getAgent(tx, agentId)
  const server = await getServer(tx, serverId)
  const { skills } = adapterFor(server.kind)
  if (!skills) {
    throw new AppError('bad_request', 'Chọn skill cần nối Hermes bằng tài khoản dashboard')
  }
  return { skills, endpoint: endpointOf(server, profile, services) }
}
