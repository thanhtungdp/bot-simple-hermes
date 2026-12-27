import type { AddressInfo } from 'node:net'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createHarness, type Harness } from '../../test/harness'

let h: Harness
let endpoint: URL
beforeAll(async () => {
  h = await createHarness()
  await h.app.listen({ host: '127.0.0.1', port: 0 })
  endpoint = new URL(`http://127.0.0.1:${(h.app.server.address() as AddressInfo).port}/mcp`)
})
afterAll(() => h.close())

async function connect(token: string) {
  const client = new Client({ name: 'thử', version: '1' })
  const transport = new StreamableHTTPClientTransport(endpoint, {
    requestInit: { headers: { authorization: `Bearer ${token}` } },
  })
  await client.connect(transport as never)
  return client
}

describe('MCP', () => {
  it('gửi tin qua công cụ, có nhật ký nguồn mcp', async () => {
    const { token } = await h.createUser()
    const { body } = await h.call(token, 'POST', '/v1/conversations', { title: 'Bot' })
    const client = await connect(token)
    const result = await client.callTool({
      name: 'chat_send_message',
      arguments: { conversationId: body.id, text: 'Xin chào từ bot' },
    })
    const [content] = result.content as { text: string }[]
    expect(JSON.parse(content?.text ?? '')).toMatchObject({ seq: 1, text: 'Xin chào từ bot' })
    const audit = await h.call(token, 'GET', '/v1/audit?operation=chat.sendMessage&source=mcp')
    expect(audit.body.items).toHaveLength(1)
    await client.close()
  })

  it('chỉ thấy công cụ đúng quyền, không bao giờ thấy công cụ quản trị', async () => {
    const reader = await connect((await h.createUser('owner', ['chat.read'])).token)
    const names = (await reader.listTools()).tools.map((t) => t.name)
    expect(names).toEqual([
      'users_me',
      'users_list',
      'chat_list_conversations',
      'chat_list_messages',
      'chat_search',
      'chat_list_members',
      'chat_list_files',
      'chat_list_links',
      'chat_list_my_files',
      'chat_list_my_links',
      'board_list',
      'files_get',
      'agents_list',
      'chart_get',
    ])
    const denied = await reader.callTool({
      name: 'chat_send_message',
      arguments: { conversationId: crypto.randomUUID(), text: 'x' },
    })
    expect(denied.isError).toBe(true)
    await reader.close()

    const owner = await connect((await h.createUser()).token)
    const all = (await owner.listTools()).tools.map((t) => t.name).join()
    expect(all).not.toMatch(/api_keys|webhooks|audit/)
    await owner.close()
  })

  it('không có khóa thì bị từ chối', async () => {
    await expect(connect('sai')).rejects.toThrow()
  })
})
