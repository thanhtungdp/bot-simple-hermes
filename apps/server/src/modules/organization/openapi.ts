/** Các đường dẫn mở công khai, không đi qua `defineOperation` vì chưa có ai đăng nhập. */
export const describeOrganizationPaths = (organization: object) => ({
  '/v1/organization': {
    get: {
      operationId: 'organization.get',
      summary: 'Tên và logo của tổ chức, không cần đăng nhập',
      tags: ['organization'],
      security: [],
      responses: {
        200: {
          description: 'Thành công',
          content: { 'application/json': { schema: organization } },
        },
      },
    },
  },
  '/v1/organization/logo/{id}': {
    get: {
      operationId: 'organization.logo',
      summary: 'Ảnh logo dạng PNG, không cần đăng nhập',
      tags: ['organization'],
      security: [],
      parameters: [
        { name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } },
        { name: 'icon', in: 'query', required: false, schema: { type: 'boolean' } },
      ],
      responses: {
        200: {
          description: 'Ảnh logo',
          content: { 'image/png': { schema: { type: 'string', format: 'binary' } } },
        },
      },
    },
  },
})
