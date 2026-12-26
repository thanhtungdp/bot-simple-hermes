import type {
  Field,
  Form,
  FormAnswers,
  FormChange,
  FormQuestion,
  FormReceipt,
  NewForm,
  PublicForm,
  PublicQuestion,
  Table,
} from '@simple/contracts'
import { fitsForm, parseNumber } from '@simple/contracts/table-values'
import type { MessageKey } from '@simple/i18n'
import { ApiError, request } from '../api'

export const formApi = {
  list: (tableId: string) => request<{ items: Form[] }>('GET', `/v1/tables/${tableId}/forms`),
  create: (tableId: string, body: NewForm) =>
    request<Form>('POST', `/v1/tables/${tableId}/forms`, body),
  update: (id: string, change: FormChange) => request<Form>('PATCH', `/v1/forms/${id}`, change),
  remove: (id: string) => request('DELETE', `/v1/forms/${id}`),

  /** Hai lời gọi của người điền, không cần đăng nhập. */
  open: (token: string) => request<PublicForm>('GET', `/hooks/form/${encodeURIComponent(token)}`),
  /** Gửi lại cùng `key` thì không thành hai dòng. */
  submit: (token: string, body: FormAnswers, key: string) =>
    request<FormReceipt>('POST', `/hooks/form/${encodeURIComponent(token)}`, body, 30_000, {
      'idempotency-key': key,
    }),
}

export const formFields = (fields: readonly Field[]) => fields.filter(({ type }) => fitsForm(type))
export const freshQuestion = (field: Field, required = false): FormQuestion => ({
  field: field.id,
  label: '',
  help: '',
  required,
})

/** Biểu mẫu mới hỏi sẵn mọi cột hỏi được, bớt đi nhanh hơn là thêm từng câu. */
export const blankForm = ({ name, fields }: Table): NewForm => ({
  title: name,
  intro: '',
  thanks: '',
  questions: formFields(fields).map((field, index) => freshQuestion(field, index === 0)),
})

export type Answers = Record<string, string | boolean>

/** Câu nào chưa ổn thì báo ngay trên máy người điền, bằng ngôn ngữ họ đang xem. */
export function checkAnswers(questions: readonly PublicQuestion[], answers: Answers) {
  const problems: Record<string, MessageKey> = {}
  for (const { id, required, type } of questions) {
    const answer = answers[id]
    const text = typeof answer === 'string' ? answer.trim() : answer
    if (!text) {
      if (required) problems[id] = 'form.needed'
    } else if (type === 'number' || type === 'money') {
      if (parseNumber(String(text), type === 'money') === null) problems[id] = 'form.notNumber'
    }
  }
  return problems
}

/** Máy chủ từ chối câu nào, để đưa lời báo về đúng câu đó. */
export const refusedAnswers = (error: unknown): Record<string, string> =>
  error instanceof ApiError
    ? Object.fromEntries(error.issues.map(({ path, message }) => [path, message]))
    : {}
