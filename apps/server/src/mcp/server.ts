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
import type { Services } from '../platform/services'
import { VERSION } from '../version'

const describeTool = (name: string, op: AnyOperation) => ({
  name,
  description: op.summary,
  inputSchema: z.toJSONSchema(op.input, { io: 'input' }) as { type: 'object' },
  annotations: { readOnlyHint: op.kind === 'query' },
})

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
      .map(([name, op]) => describeTool(name, op)),
  }))

  server.setRequestHandler(CallToolRequestSchema, async ({ params }) => {
    const op = registry.mcp.get(params.name)
    if (!op || (!op.permission && !allowed(op))) return failure(`Không có công cụ ${params.name}`)
    try {
      const result = await execute(services, op, params.arguments, meta)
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
