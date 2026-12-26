import { FormAnswers, FormReceipt, PublicForm, type RecordFields } from '@simple/contracts'
import { z } from 'zod'
import { AppError, type Issue, notFound } from '../../../kernel/errors'
import { defineOperation } from '../../../kernel/operation'
import { createRecords } from '../../records'
import { type Directory, loadTableUnchecked, readValue } from '../../tables'
import { countSubmission, getOpenForm } from '../forms.repo'
import { askedOf, toPublic } from '../questions'

/** Biểu mẫu không hỏi cột người, nên không cần đọc danh sách nhân viên. */
const NOBODY: Directory = { nameOf: () => '', find: () => [], sorted: [] }

/** Hai thao tác nội bộ, chỉ route `/hooks/form/:token` gọi được sau khi đã kiểm tra mã. */
export const showForm = defineOperation({
  name: 'forms.show',
  summary: 'Phần của biểu mẫu mà người điền được thấy',
  kind: 'query',
  input: z.object({}),
  output: PublicForm,
  permission: 'data.write',
  handler: async (ctx) => {
    const { tableId, config } = await getOpenForm(ctx.tx, { id: ctx.principal.id })
    const form = toPublic(await loadTableUnchecked(ctx.tx, tableId), config)
    if (form.questions.length === 0) throw notFound('biểu mẫu')
    return form
  },
})

export const submitForm = defineOperation({
  name: 'forms.submit',
  summary: 'Nhận một lần điền biểu mẫu công khai thành một dòng mới',
  kind: 'mutation',
  input: FormAnswers,
  output: FormReceipt,
  permission: 'data.write',
  emits: ['records.changed'],
  handler: async (ctx, { answers, website }) => {
    const { id, tableId, config } = await getOpenForm(ctx.tx, { id: ctx.principal.id })
    const receipt = { thanks: config.thanks }
    // Máy gửi rác điền cả ô ẩn. Trả lời như thường để nó không biết mà tránh.
    if (website) return receipt
    const table = await loadTableUnchecked(ctx.tx, tableId)
    const fields: RecordFields = {}
    const issues: Issue[] = []
    // Chỉ đọc đúng các cột được hỏi. Người ngoài gửi thêm cột khác thì bỏ qua.
    for (const { question, field } of askedOf(table, config)) {
      const reading = readValue(field, answers[field.id] ?? null, NOBODY)
      if ('problem' in reading) issues.push({ path: field.id, message: reading.problem })
      else if (reading.value !== null && reading.value !== false) fields[field.id] = reading.value
      else if (question.required) issues.push({ path: field.id, message: 'Câu này cần trả lời' })
    }
    if (issues.length > 0) throw new AppError('bad_request', 'Có câu chưa điền đúng', issues)
    if (Object.keys(fields).length === 0) {
      throw new AppError('bad_request', 'Biểu mẫu chưa có câu trả lời nào')
    }
    await createRecords(ctx, { table, directory: NOBODY }, [fields])
    await countSubmission(ctx.tx, id)
    return receipt
  },
})
