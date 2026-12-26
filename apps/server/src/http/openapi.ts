import {
  ErrorResponse,
  EVENT_SCHEMAS,
  FileInfo,
  Organization,
  RecordExport,
  Timestamp,
} from '@simple/contracts'
import { z } from 'zod'
import type { AnyOperation } from '../kernel/operation'
import type { Registry } from '../kernel/registry'
import { describeBotApiPaths } from '../modules/bot-api'
import { describeFilePaths } from '../modules/files'
import { describeOrganizationPaths } from '../modules/organization'
import { describeExportPaths } from '../modules/records'

type Json = Record<string, unknown>

const jsonSchema = (schema: z.ZodType, io: 'input' | 'output'): Json => {
  const { $schema: _, ...rest } = z.toJSONSchema(schema, { io, target: 'draft-2020-12' })
  return rest
}

const errorResponse = (description: string) => ({
  description,
  content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } },
})

function describeInput(op: AnyOperation) {
  const schema = jsonSchema(op.input, 'input') as { properties?: Json; required?: string[] }
  const properties = { ...schema.properties }
  const required = new Set(schema.required)
  const pathParams = [...(op.http?.path ?? '').matchAll(/:(\w+)/g)].map(([, name = '']) => name)

  const parameters = pathParams.map((name) => {
    const param = { name, in: 'path', required: true, schema: properties[name] }
    delete properties[name]
    required.delete(name)
    return param as Json
  })

  if (op.http?.method === 'GET') {
    for (const [name, value] of Object.entries(properties)) {
      parameters.push({ name, in: 'query', required: required.has(name), schema: value })
    }
    return { parameters }
  }
  if (op.kind === 'mutation' && !op.secretOutput) {
    parameters.push({
      name: 'Idempotency-Key',
      in: 'header',
      required: false,
      description: 'Gửi lại cùng mã thì nhận lại đúng kết quả cũ, không thực hiện hai lần.',
      schema: { type: 'string', maxLength: 200 },
    })
  }
  if (Object.keys(properties).length === 0) return { parameters }
  const body = { type: 'object', properties, required: [...required], additionalProperties: false }
  return {
    parameters,
    requestBody: { required: required.size > 0, content: { 'application/json': { schema: body } } },
  }
}

function describeOperation(op: AnyOperation): Json {
  return {
    operationId: op.name,
    summary: op.summary,
    tags: [op.name.split('.')[0]],
    'x-permission': op.permission,
    ...(op.emits?.length ? { 'x-emits': op.emits } : {}),
    ...describeInput(op),
    responses: {
      200: {
        description: 'Thành công',
        content: { 'application/json': { schema: jsonSchema(op.output, 'output') } },
      },
      400: errorResponse('Dữ liệu không hợp lệ'),
      401: errorResponse('Chưa đăng nhập'),
      403: errorResponse('Thiếu quyền'),
      429: errorResponse('Gọi quá nhiều lần'),
    },
  }
}

const WITHHELD = z
  .literal(true)
  .optional()
  .describe('Có mặt khi phần chữ đã bị bỏ trống vì đến từ nơi có dữ liệu gắn nhãn nhạy cảm')

function describeWebhooks(): Json {
  return Object.fromEntries(
    Object.entries(EVENT_SCHEMAS).map(([type, data]) => [
      type,
      {
        post: {
          summary: `Sự kiện ${type}`,
          description: 'Ký theo chuẩn Standard Webhooks.',
          requestBody: {
            content: {
              'application/json': {
                schema: jsonSchema(
                  z.object({
                    type: z.literal(type),
                    timestamp: Timestamp,
                    data,
                    withheld: WITHHELD,
                  }),
                  'output',
                ),
              },
            },
          },
          responses: { 200: { description: 'Đã nhận. Mọi mã 2xx đều được chấp nhận.' } },
        },
      },
    ]),
  )
}

/** Giữ các phương thức đã khai báo khi một đường dẫn có cả phần công khai lẫn thao tác. */
const mergeInto = (paths: Record<string, Json>, extra: Record<string, Json>) =>
  Object.fromEntries(
    Object.entries(extra).map(([path, methods]) => [path, { ...paths[path], ...methods }]),
  )

export function buildOpenApi(registry: Registry, version: string): Json {
  const paths: Record<string, Json> = {}
  for (const op of registry.http) {
    if (!op.http) continue
    const path = op.http.path.replace(/:(\w+)/g, '{$1}')
    paths[path] = { ...paths[path], [op.http.method.toLowerCase()]: describeOperation(op) }
  }
  return {
    openapi: '3.1.0',
    info: { title: 'Simple API', version },
    security: [{ apiKey: [] }],
    paths: {
      ...paths,
      ...describeBotApiPaths(),
      ...describeFilePaths(jsonSchema(FileInfo, 'output')),
      ...describeExportPaths(jsonSchema(RecordExport.omit({ tableId: true, as: true }), 'input')),
      ...mergeInto(paths, describeOrganizationPaths(jsonSchema(Organization, 'output'))),
    },
    webhooks: describeWebhooks(),
    components: {
      securitySchemes: { apiKey: { type: 'http', scheme: 'bearer' } },
      schemas: { Error: jsonSchema(ErrorResponse, 'output') },
    },
  }
}
