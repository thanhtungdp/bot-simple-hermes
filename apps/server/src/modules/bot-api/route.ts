import { Readable } from 'node:stream'
import type { FastifyError, FastifyInstance, FastifyReply, FastifyRequest } from 'fastify'
import type { z } from 'zod'
import { AppError } from '../../kernel/errors'
import { type CallMeta, execute } from '../../kernel/execute'
import type { Logger } from '../../platform/logger'
import type { Services } from '../../platform/services'
import { saveAgentFile } from '../files'
import { authenticateBot } from './bot-api.repo'
import { toMarkdown } from './format'
import { openBotChat, postBotMessage } from './operations/post-message'
import { parseFields, readBotRequest, registerBotBodies } from './request'

type Bot = NonNullable<Awaited<ReturnType<typeof authenticateBot>>>
type Posted = z.infer<typeof postBotMessage.output>

const FILE_FIELDS: Record<string, string> = {
  senddocument: 'document',
  sendphoto: 'photo',
  sendvideo: 'video',
  sendaudio: 'audio',
  sendvoice: 'voice',
}

const describeBot = ({ number, name }: Bot) => ({
  id: Number(number),
  is_bot: true,
  first_name: name,
})

/** `message_id` là số thứ tự trong cuộc trò chuyện, nên là số nguyên như Telegram. */
const describeMessage = (bot: Bot, { message, chat, threadSeq }: Posted) => ({
  message_id: message.seq,
  ...(threadSeq === null ? {} : { message_thread_id: threadSeq }),
  date: Math.floor(Date.parse(message.createdAt) / 1000),
  from: describeBot(bot),
  chat: {
    id: chat.id,
    type: chat.kind === 'channel' ? 'group' : 'private',
    title: chat.title,
  },
  ...(message.files.length > 0 ? { caption: message.text } : { text: message.text }),
})

const metaOf = (request: FastifyRequest, bot: Bot): CallMeta => {
  const key = request.headers['idempotency-key']
  return {
    principal: {
      kind: 'bot',
      id: bot.id,
      userId: null,
      name: bot.name,
      permissions: new Set(['chat.write'] as const),
    },
    source: 'hook',
    traceId: request.id,
    log: request.log as never,
    idempotencyKey: typeof key === 'string' ? key.slice(0, 200) : undefined,
  }
}

async function send(services: Services, request: FastifyRequest, bot: Bot, field?: string) {
  const { raw, upload } = await readBotRequest(request)
  const fields = parseFields(raw)
  const meta = metaOf(request, bot)
  const chatId = fields.chat_id
  const content = field ? fields.caption : fields.text
  if (!field && !content) throw new AppError('bad_request', 'text: Thiếu nội dung tin')
  const fileIds: string[] = []
  if (field) {
    if (upload?.field !== field) {
      throw new AppError('bad_request', `${field}: Hãy gửi file bằng multipart/form-data`)
    }
    const { conversationId } = (await execute(services, openBotChat, { chatId }, meta)) as z.infer<
      typeof openBotChat.output
    >
    const { name, mime, data } = upload
    const file = { name, mime, size: data.length, body: Readable.from(data) }
    fileIds.push(await saveAgentFile(services, conversationId, file, request.log as Logger))
  }
  const input = {
    chatId,
    text: toMarkdown(content, fields.parse_mode),
    fileIds,
    threadRef: fields.message_thread_id,
    replyRef: fields.reply_to_message_id ?? fields.reply_parameters?.message_id,
  }
  return describeMessage(bot, (await execute(services, postBotMessage, input, meta)) as Posted)
}

const failed = (reply: FastifyReply, status: number, description: string) =>
  reply.status(status).send({ ok: false, error_code: status, description })

/** Đường dẫn, tên trường và câu trả lời theo Telegram, để công cụ có sẵn chỉ cần đổi địa chỉ. */
export async function registerBotApi(parent: FastifyInstance, services: Services) {
  await parent.register(async (app) => {
    await registerBotBodies(app, services.config.MAX_FILE_MB)
    app.setErrorHandler((error: FastifyError | AppError, request, reply) => {
      const status = error instanceof AppError ? error.status : (error.statusCode ?? 500)
      if (status >= 500) request.log.error({ err: error }, 'Lỗi chưa xử lý')
      return failed(reply, status, status >= 500 ? 'Hệ thống gặp lỗi' : error.message)
    })
    app.route<{ Params: { token: string; method: string } }>({
      method: ['GET', 'POST'],
      url: '/bot:token/:method',
      handler: async (request, reply) => {
        const bot = await authenticateBot(services.db, request.params.token)
        if (!bot) return failed(reply, 401, 'Mã của bot không đúng, đã đổi, hoặc bot đang tắt')
        const method = request.params.method.toLowerCase()
        if (method === 'getme') return { ok: true, result: describeBot(bot) }
        const field = FILE_FIELDS[method]
        if (method !== 'sendmessage' && !field) {
          return failed(reply, 404, 'Có getMe, sendMessage, sendPhoto, sendDocument, sendVideo')
        }
        return { ok: true, result: await send(services, request, bot, field) }
      },
    })
  })
}
