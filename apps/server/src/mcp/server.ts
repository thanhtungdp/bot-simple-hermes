import { Server } from '@modelcontextprotocol/sdk/server/index.js'
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js'
import { CallToolRequestSchema, ListToolsRequestSchema } from '@modelcontextprotocol/sdk/types.js'
import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { requirePrincipal } from '../http/auth'
import { AppError } from '../kernel/errors'
import { type CallMeta, execute } from '../kernel/execute'
import type { AnyOperation } from '../kernel/operation'
import type { Registry } from '../kernel/registry'
import { actForAsker, RUN_CODE } from '../modules/agents'
import type { Services } from '../platform/services'
import { VERSION } from '../version'

const CODE_FIELD = {
  type: 'string',
  description: 'Code given at the top of the latest message, tells Simple who is asking',
}

function describeTool(name: string, op: AnyOperation, forBot: boolean) {
  const schema = z.toJSONSchema(op.input, { io: 'input' }) as {
    type: 'object'
    properties?: Record<string, object>
  }
  return {
    name,
    description: op.summary,
    inputSchema: forBot
      ? { ...schema, properties: { ...schema.properties, [RUN_CODE]: CODE_FIELD } }
      : schema,
    annotations: { readOnlyHint: op.kind === 'query' },
  }
}

/** Bot thì đổi thành bot làm thay người hỏi, và bỏ mã việc ra khỏi phần gửi cho thao tác. */
async function resolveCall(services: Services, meta: CallMeta, args: Record<string, unknown> = {}) {
  if (meta.principal.kind !== 'bot') return { meta, input: args }
  const { [RUN_CODE]: code, ...input } = args
  const given = typeof code === 'string' && code ? code : undefined
  return { meta: { ...meta, principal: await actForAsker(services, meta.principal, given) }, input }
}

const failure = (message: string) => ({
  isError: true,
  content: [{ type: 'text' as const, text: message }],
})

function createMcpServer(services: Services, registry: Registry, meta: CallMeta) {
  const server = new Server({ name: 'simple', version: VERSION }, { capabilities: { tools: {} } })
  // Thao tác chỉ cần đăng nhập là của con người, bot vào bằng mã riêng thì không dùng.
  const allowed = (op: AnyOperation) =>
    op.permission ? meta.principal.permissions.has(op.permission) : meta.principal.kind !== 'bot'

  server.setRequestHandler(ListToolsRequestSchema, async () => ({
    tools: [...registry.mcp]
      .filter(([, op]) => allowed(op))
      .map(([name, op]) => describeTool(name, op, meta.principal.kind === 'bot')),
  }))

  server.setRequestHandler(CallToolRequestSchema, async ({ params }) => {
    const op = registry.mcp.get(params.name)
    if (!op || (!op.permission && !allowed(op))) return failure(`Không có công cụ ${params.name}`)
    try {
      const call = await resolveCall(services, meta, params.arguments)
      const result = await execute(services, op, call.input, call.meta)
      return { content: [{ type: 'text', text: JSON.stringify(result) }] }
    } catch (error) {
      if (error instanceof AppError) {
        const issues = error.issues?.map((i) => `${i.path}: ${i.message}`).join('; ')
        return failure(issues ? `${error.message}: ${issues}` : error.message)
      }
      meta.log.error({ err: error, tool: params.name }, 'Công cụ MCP lỗi')
      return failure(`Hệ thống gặp lỗi, mã theo dõi ${meta.traceId}`)
    }
  })
  return server
}

/** Mỗi yêu cầu độc lập, không giữ phiên, nên API khởi động lại không làm đứt bot. */
export function registerMcp(app: FastifyInstance, services: Services, registry: Registry) {
  app.post('/mcp', async (request, reply) => {
    const principal = requirePrincipal(request)
    const server = createMcpServer(services, registry, {
      principal,
      source: 'mcp',
      traceId: request.id,
      log: request.log as never,
    })
    const transport = new StreamableHTTPServerTransport({
      sessionIdGenerator: undefined,
      enableJsonResponse: true,
    })
    reply.hijack()
    reply.raw.on('close', () => void server.close())
    reply.raw.setHeader('x-request-id', request.id)
    await server.connect(transport as never)
    await transport.handleRequest(request.raw, reply.raw, request.body)
  })
  app.route({
    method: ['GET', 'DELETE'],
    url: '/mcp',
    handler: (_request, reply) => reply.status(405).header('allow', 'POST').send(),
  })
}
