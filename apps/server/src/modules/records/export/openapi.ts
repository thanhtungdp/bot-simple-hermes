/** Trả về nội dung file thô nên không khai báo được bằng `defineOperation`. */
const binary = { schema: { type: 'string', format: 'binary' } }

export const describeExportPaths = (scope: object) => ({
  '/v1/tables/{tableId}/export': {
    get: {
      operationId: 'records.export',
      summary: 'Tải bảng về thành file Excel hoặc CSV',
      description:
        'Số, tiền và ngày trong file Excel là số thật. Excel nhận nhiều nhất 1.048.575 dòng, ' +
        'nhiều hơn thì dùng CSV.',
      tags: ['records'],
      'x-permission': 'data.export',
      parameters: [
        {
          name: 'tableId',
          in: 'path',
          required: true,
          schema: { type: 'string', format: 'uuid' },
        },
        { name: 'as', in: 'query', schema: { type: 'string', enum: ['xlsx', 'csv'] } },
        {
          name: 'query',
          in: 'query',
          description: 'Bộ lọc, cách sắp xếp và các cột muốn lấy, viết bằng JSON',
          content: { 'application/json': { schema: scope } },
        },
      ],
      responses: {
        200: {
          description: 'Thành công',
          content: {
            'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': binary,
            'text/csv': binary,
          },
        },
      },
    },
  },
})
