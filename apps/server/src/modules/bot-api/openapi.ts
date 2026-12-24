/** Đường dẫn theo kiểu Telegram, mã nằm ngay trên đường dẫn nên không khai báo bằng `defineOperation`. */
const string = { type: 'string' }
const target = {
  chat_id: { ...string, description: 'Mã kênh, mã người, hoặc email của người nhận.' },
  message_thread_id: {
    type: ['integer', 'string'],
    description: 'Số của topic, hoặc message_id của tin mở đầu chủ đề. Chỉ dùng trong kênh.',
  },
  reply_parameters: {
    type: 'object',
    description: '`{ message_id }` của tin cần trả lời.',
  },
  parse_mode: { ...string, enum: ['HTML', 'Markdown', 'MarkdownV2'] },
}
const describe = (summary: string, type: string, properties: object, required: string[]) => ({
  post: {
    summary,
    tags: ['botApi'],
    security: [],
    parameters: [{ name: 'token', in: 'path', required: true, schema: string }],
    requestBody: {
      required: true,
      content: { [type]: { schema: { type: 'object', properties, required } } },
    },
    responses: {
      200: { description: '`{ ok: true, result }` với `result.message_id` là số của tin vừa gửi' },
      400: { description: '`{ ok: false, error_code, description }`' },
    },
  },
})
const fileBody = (field: string) => ({
  ...target,
  [field]: { type: 'string', format: 'binary' },
  caption: string,
})

export const describeBotApiPaths = () => ({
  '/bot{token}/sendMessage': describe(
    'Nhắn tin dưới tên bot, dùng như Telegram',
    'application/json',
    { ...target, text: string },
    ['chat_id', 'text'],
  ),
  '/bot{token}/sendDocument': describe(
    'Gửi file dưới tên bot',
    'multipart/form-data',
    fileBody('document'),
    ['chat_id', 'document'],
  ),
  '/bot{token}/sendPhoto': describe(
    'Gửi ảnh dưới tên bot',
    'multipart/form-data',
    fileBody('photo'),
    ['chat_id', 'photo'],
  ),
})
