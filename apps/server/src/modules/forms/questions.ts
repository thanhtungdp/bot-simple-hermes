import { type FormQuestion, fitsForm, type NewForm, type PublicForm } from '@simple/contracts'
import { AppError } from '../../kernel/errors'
import { findField, type LoadedTable, type StoredField } from '../tables'

/** Lưu theo mã cột, để đổi tên cột không làm hỏng biểu mẫu đang dùng. */
export function readForm({ fields }: LoadedTable, input: NewForm): NewForm {
  const questions = input.questions.map((question) => {
    const field = findField(fields, question.field)
    if (!fitsForm(field.type)) {
      throw new AppError('bad_request', `Cột ${field.name} không đưa vào biểu mẫu công khai được`)
    }
    return { ...question, field: field.id }
  })
  if (new Set(questions.map(({ field }) => field)).size < questions.length) {
    throw new AppError('bad_request', 'Mỗi cột chỉ hỏi một lần trong một biểu mẫu')
  }
  return { ...input, questions }
}

export interface Asked {
  question: FormQuestion
  field: StoredField
}

/** Cột đã xóa hoặc đổi sang loại không hỏi được thì câu đó tự ẩn, phần còn lại vẫn điền được. */
export const askedOf = ({ fields }: LoadedTable, { questions }: NewForm): Asked[] =>
  questions.flatMap((question) => {
    const field = fields.find(({ id }) => id === question.field)
    return field && fitsForm(field.type) ? [{ question, field }] : []
  })

export const toPublic = (table: LoadedTable, form: NewForm): PublicForm => ({
  title: form.title,
  intro: form.intro,
  questions: askedOf(table, form).flatMap(({ question: { label, help, required }, field }) =>
    fitsForm(field.type)
      ? [
          {
            id: field.id,
            label: label || field.name,
            help,
            required,
            type: field.type,
            currency: field.currency,
            choices: field.choices.map(({ id, name }) => ({ id, name })),
          },
        ]
      : [],
  ),
})
