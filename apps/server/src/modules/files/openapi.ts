/** Hai đường dẫn mang nội dung file thô nên không khai báo được bằng `defineOperation`. */
const id = (name: string) => ({
  name,
  in: 'path',
  required: true,
  schema: { type: 'string', format: 'uuid' },
})
const flag = (name: string, description: string) => ({
  name,
  in: 'query',
  required: false,
  description,
  schema: { type: 'boolean' },
})
const raw = { '*/*': { schema: { type: 'string', format: 'binary' } } }

export const describeFilePaths = (fileInfo: object) => ({
  '/v1/conversations/{conversationId}/files': {
    post: {
      operationId: 'files.upload',
      summary: 'Tải file lên để gửi kèm tin nhắn',
      description: 'Thân yêu cầu là nội dung file. Đưa `id` trả về vào `fileIds` khi gửi tin.',
      tags: ['files'],
      'x-permission': 'chat.write',
      parameters: [
        id('conversationId'),
        { name: 'name', in: 'query', required: true, schema: { type: 'string', maxLength: 200 } },
        {
          name: 'duration',
          in: 'query',
          required: false,
          description: 'Số giây. Có thì file hiện thành tin thoại.',
          schema: { type: 'integer' },
        },
      ],
      requestBody: { required: true, content: raw },
      responses: {
        200: { description: 'Thành công', content: { 'application/json': { schema: fileInfo } } },
      },
    },
  },
  '/v1/tables/{tableId}/files': {
    post: {
      operationId: 'tables.upload',
      summary: 'Tải file lên để đưa vào ô Tệp đính kèm hoặc Hình ảnh',
      description:
        'Thân yêu cầu là nội dung file. Đưa `id` trả về vào ô khi tạo hoặc sửa dòng. ' +
        'File không ô nào giữ thì sau một ngày bị dọn.',
      tags: ['tables'],
      'x-permission': 'data.write',
      parameters: [
        id('tableId'),
        { name: 'name', in: 'query', required: true, schema: { type: 'string', maxLength: 200 } },
      ],
      requestBody: { required: true, content: raw },
      responses: {
        200: { description: 'Thành công', content: { 'application/json': { schema: fileInfo } } },
      },
    },
  },
  '/v1/files/{id}/content': {
    get: {
      operationId: 'files.content',
      summary: 'Nội dung file, hỗ trợ đọc từng đoạn bằng Range',
      tags: ['files'],
      'x-permission': 'chat.read',
      parameters: [
        id('id'),
        flag('preview', 'Lấy ảnh thu nhỏ nếu có'),
        flag('download', 'Luôn tải về thay vì mở trong trình duyệt'),
      ],
      responses: { 200: { description: 'Nội dung file', content: raw } },
    },
  },
})
