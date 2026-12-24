import multipart from '@fastify/multipart'
import { MAX_MESSAGE_LENGTH } from '@simple/contracts'
import type { FastifyInstance, FastifyRequest } from 'fastify'
import { z } from 'zod'
import { AppError } from '../../kernel/errors'

const MB = 1024 * 1024
/** Cả file nằm trong bộ nhớ lúc nhận, vì `chat_id` có thể đứng sau file. */
const MAX_UPLOAD_MB = 50

const text = z.coerce.string().trim()
const ref = z.coerce
  .string()
  .regex(/^(\d{1,15}|[\da-f-]{36})$/i, 'Phải là message_id của một tin')
  .optional()

/** Các trường dùng chung tên với Telegram. Trường khác được bỏ qua, như Telegram vẫn làm. */
const Fields = z.object({
  chat_id: text.min(1, 'Thiếu chat_id'),
  text: text.max(MAX_MESSAGE_LENGTH).default(''),
  caption: text.max(MAX_MESSAGE_LENGTH).default(''),
  parse_mode: text.optional(),
  message_thread_id: ref,
  reply_to_message_id: ref,
  reply_parameters: z
    .preprocess(
      (value) => (typeof value === 'string' ? JSON.parse(value) : value),
      z.object({ message_id: ref }),
    )
    .optional(),
})
export type BotFields = z.infer<typeof Fields>

export interface Upload {
  field: string
  name: string
  mime: string
  data: Buffer
}

export async function registerBotBodies(app: FastifyInstance, maxFileMb: number) {
  app.addContentTypeParser(
    'application/x-www-form-urlencoded',
    { parseAs: 'string' },
    (_request, body, done) => done(null, Object.fromEntries(new URLSearchParams(String(body)))),
  )
  await app.register(multipart, {
    limits: { files: 1, fields: 30, fileSize: Math.min(maxFileMb, MAX_UPLOAD_MB) * MB },
  })
}

/** Telegram nhận tham số ở cả đường dẫn, JSON, form thường và form kèm file. */
export async function readBotRequest(request: FastifyRequest) {
  const raw: Record<string, unknown> = { ...(request.query as object) }
  let upload: Upload | undefined
  if (request.isMultipart()) {
    for await (const part of request.parts()) {
      if (part.type === 'field') raw[part.fieldname] = part.value
      else {
        const { fieldname: field, filename: name, mimetype: mime } = part
        upload = { field, name: name || 'file', mime, data: await part.toBuffer() }
      }
    }
  } else if (request.body && typeof request.body === 'object') Object.assign(raw, request.body)
  return { raw, upload }
}

export function parseFields(raw: Record<string, unknown>): BotFields {
  try {
    return Fields.parse(raw)
  } catch (error) {
    const issue = error instanceof z.ZodError ? error.issues[0] : undefined
    throw new AppError(
      'bad_request',
      issue ? `${issue.path.join('.')}: ${issue.message}` : 'JSON sai',
    )
  }
}
