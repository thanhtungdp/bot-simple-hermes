import type { AddressInfo } from 'node:net'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js'
import { agentRuns, agentServers, agents, conversations, messages } from '@simple/db'
import type { Harness } from './harness'

const first = <T>([row]: T[]): T => {
  if (!row) throw new Error('Không tạo được dữ liệu thử')
  return row
}

/** Một bot nối vào MCP bằng mã của nó, như Hermes vẫn làm. */
export async function createMcpBot(h: Harness, ownerToken: string, name: string) {
  const { db } = h.services
  const server = first(
    await db
      .insert(agentServers)
      .values({ kind: 'hermes', name: 'Hermes', baseUrl: 'http://x.test', credential: 'x' })
      .returning(),
  )
  const bot = first(
    await db
      .insert(agents)
      .values({ serverId: server.id, name, color: 'blue', shape: 'round' })
      .returning(),
  )
  const issued = await h.call(ownerToken, 'POST', `/v1/agents/${bot.id}/token`, {})
  const secret = issued.body.token.token as string
  if (!h.app.server.listening) await h.app.listen({ host: '127.0.0.1', port: 0 })
  const { port } = h.app.server.address() as AddressInfo
  const client = new Client({ name: 'thử', version: '1' })
  await client.connect(
    new StreamableHTTPClientTransport(new URL(`http://127.0.0.1:${port}/mcp`), {
      requestInit: { headers: { authorization: `Bearer ${secret}` } },
    }) as never,
  )

  /** Bot đang làm một việc do người này nhờ. */
  const askedBy = async (userId: string) => {
    const room = first(
      await db.insert(conversations).values({ kind: 'channel', title: name }).returning(),
    )
    const message = first(
      await db
        .insert(messages)
        .values({
          conversationId: room.id,
          seq: 1,
          senderKind: 'user',
          senderName: 'Người hỏi',
          senderId: userId,
          text: 'hỏi',
        })
        .returning(),
    )
    return first(
      await db
        .insert(agentRuns)
        .values({
          conversationId: room.id,
          agentId: bot.id,
          triggerMessageId: message.id,
          lane: room.id,
          requestedBy: userId,
          status: 'running',
          leaseUntil: new Date(Date.now() + 3_600_000),
        })
        .returning(),
    )
  }
  const run = async (tool: string, args: Record<string, unknown> = {}) => {
    const result = await client.callTool({ name: tool, arguments: args })
    const text = (result.content as { text: string }[])[0]?.text ?? ''
    return result.isError ? { error: text } : JSON.parse(text)
  }
  return { bot, secret, client, run, askedBy }
}

export type McpBot = Awaited<ReturnType<typeof createMcpBot>>
