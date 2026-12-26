import { type AgentEndpoint, AgentError, type AgentTools } from '@simple/agent-core'
import { z } from 'zod'
import { callSignedIn, expectOk, profileQuery, readJson } from './session'
import { openSocket } from './socket'

const PATH = '/api/mcp/servers'
const NAME = 'simple'
/** Hermes nối tới Simple rồi mới trả lời, nên chờ lâu hơn các lời gọi khác. */
const TEST_TIMEOUT_MS = 45_000

const Servers = z.looseObject({
  servers: z.array(z.looseObject({ name: z.string(), url: z.string().nullish() })),
})
const Tested = z.looseObject({
  ok: z.boolean(),
  error: z.string().nullish(),
  tools: z.array(z.unknown()).default([]),
})

async function serversOf(endpoint: AgentEndpoint) {
  const response = await callSignedIn(endpoint, `${PATH}${profileQuery(endpoint)}`, 'GET')
  if ([404, 405].includes(response.status)) {
    await response.body?.cancel()
    throw new AgentError('rejected', 'Bản Hermes này chưa cho thêm MCP từ xa. Hãy cập nhật Hermes')
  }
  return (await readJson(response, Servers)).servers
}

const pathOf = (endpoint: AgentEndpoint, name: string, action = '') =>
  `${PATH}/${encodeURIComponent(name)}${action}${profileQuery(endpoint)}`

const remove = async (endpoint: AgentEndpoint, name: string) =>
  expectOk(await callSignedIn(endpoint, pathOf(endpoint, name), 'DELETE'))

/** Bot đang chạy cũng thấy công cụ mới. Không được thì cuộc trò chuyện mới vẫn có. */
async function reload(endpoint: AgentEndpoint) {
  const socket = await openSocket(endpoint)
  try {
    const { profile } = endpoint
    await socket.call(
      'reload.mcp',
      { confirm: true, ...(profile && { profile }) },
      z.unknown(),
      TEST_TIMEOUT_MS,
    )
  } finally {
    socket.close()
  }
}

/** Một Hermes có thể nối nhiều bản Simple, mỗi bản giữ một tên riêng. */
function freeName(taken: ReadonlySet<string>) {
  let name = NAME
  for (let number = 2; taken.has(name); number++) name = `${NAME}${number}`
  return name
}

export const tools: AgentTools = {
  connected: async (endpoint, url) =>
    (await serversOf(endpoint)).some((server) => server.url === url),

  async connect(endpoint, { url, token }) {
    const servers = await serversOf(endpoint)
    const ours = servers.filter((server) => server.url === url)
    for (const { name } of ours) await remove(endpoint, name)
    const others = servers.filter((server) => server.url !== url)
    const name = freeName(new Set(others.map((server) => server.name)))
    const body = { name, url, auth: 'header', bearer_token: token }
    await expectOk(await callSignedIn(endpoint, `${PATH}${profileQuery(endpoint)}`, 'POST', body))
    const path = pathOf(endpoint, name, '/test')
    const tested = await readJson(
      await callSignedIn(endpoint, path, 'POST', undefined, TEST_TIMEOUT_MS),
      Tested,
    )
    if (!tested.ok) {
      await remove(endpoint, name)
      const reason = tested.error?.replaceAll(token, '…').split('\n')[0]?.slice(0, 200) ?? ''
      throw new AgentError('rejected', `Hermes không gọi được tới ${url}. ${reason}`.trim())
    }
    await reload(endpoint).catch(() => {})
    return tested.tools.length
  },

  async disconnect(endpoint, url) {
    const ours = (await serversOf(endpoint)).filter((server) => server.url === url)
    for (const { name } of ours) await remove(endpoint, name)
    if (ours.length > 0) await reload(endpoint).catch(() => {})
  },
}
