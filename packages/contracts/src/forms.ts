import { z } from 'zod'
import { Id, Timestamp } from './common'
import { FORM_TYPES } from './table-values'

export const MAX_FORMS = 20
export const MAX_QUESTIONS = 50
export const MAX_ANSWER = 5_000

const Question = z.object({
  field: z
    .string()
    .min(1)
    .max(80)
    .describe(`Cột nhận câu trả lời, loại ${FORM_TYPES.join(', ')}`),
  label: z.string().trim().max(200).describe('Câu hỏi. Trống thì dùng tên cột'),
  help: z.string().trim().max(300).describe('Dòng giải thích nhỏ dưới câu hỏi'),
  required: z.boolean(),
})
const NewQuestion = Question.extend({
  label: Question.shape.label.default(''),
  help: Question.shape.help.default(''),
  required: Question.shape.required.default(false),
})
export type FormQuestion = z.infer<typeof Question>

const Shape = z.object({
  title: z.string().trim().min(1).max(120),
  intro: z.string().trim().max(1_000).describe('Lời giới thiệu dưới tên biểu mẫu'),
  thanks: z.string().trim().max(500).describe('Lời hiện ra sau khi gửi. Trống thì có lời mặc định'),
  questions: z.array(NewQuestion).min(1).max(MAX_QUESTIONS),
})
export const NewForm = Shape.extend({
  intro: Shape.shape.intro.default(''),
  thanks: Shape.shape.thanks.default(''),
})
export type NewForm = z.infer<typeof NewForm>
/** Phần không gửi thì giữ nguyên. */
export const FormChange = Shape.extend({ enabled: z.boolean() }).partial()
export type FormChange = z.infer<typeof FormChange>

export const Form = Shape.extend({
  id: Id,
  tableId: Id,
  questions: z.array(Question),
  url: z.string().describe('Đường dẫn công khai. Ai có đường dẫn này đều điền được'),
  enabled: z.boolean().describe('Tắt thì đường dẫn báo là biểu mẫu đã đóng'),
  submissions: z.number().int().describe('Số lần đã gửi'),
  createdAt: Timestamp,
})
export type Form = z.infer<typeof Form>

/** Đúng những gì người ngoài được thấy. */
export const PublicForm = Shape.pick({ title: true, intro: true }).extend({
  questions: z.array(
    z.object({
      id: Id,
      label: z.string(),
      help: z.string(),
      required: z.boolean(),
      type: z.enum(FORM_TYPES),
      currency: z.string().nullable().describe('Đơn vị khi câu hỏi là số tiền'),
      choices: z.array(z.object({ id: Id, name: z.string() })),
    }),
  ),
})
export type PublicForm = z.infer<typeof PublicForm>
export type PublicQuestion = PublicForm['questions'][number]

export const FormAnswers = z.object({
  answers: z.record(z.string(), z.union([z.string().max(MAX_ANSWER), z.number(), z.boolean()])),
  website: z.string().max(500).optional().describe('Ô bẫy, người thật không thấy nên luôn trống'),
})
export type FormAnswers = z.infer<typeof FormAnswers>
export const FormReceipt = z.object({ thanks: z.string() })
export type FormReceipt = z.infer<typeof FormReceipt>
