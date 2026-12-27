import type { Field, PublicQuestion, Table } from '@simple/contracts'
import { describe, expect, it } from 'vitest'
import { blankForm, checkAnswers } from './forms'

const field = (id: string, type: Field['type']) => ({ id, type, name: id }) as Field
const ask = (id: string, type: PublicQuestion['type'], required = false): PublicQuestion => ({
  id,
  type,
  required,
  label: id,
  help: '',
  currency: null,
  choices: [],
})

describe('biểu mẫu', () => {
  it('biểu mẫu mới bỏ qua cột máy tự điền và cột làm lộ dữ liệu', () => {
    const fields = [
      field('stt', 'auto'),
      field('ten', 'text'),
      field('khach', 'link'),
      field('nguoi', 'person'),
      field('tien', 'money'),
    ]
    const { questions } = blankForm({ name: 'Đơn', fields } as Table)
    expect(questions.map((item) => [item.field, item.required])).toEqual([
      ['ten', true],
      ['tien', false],
    ])
  })

  it('báo câu thiếu và số viết sai', () => {
    const questions = [ask('a', 'text', true), ask('b', 'money'), ask('c', 'check', true)]
    expect(checkAnswers(questions, { a: '  ', b: 'nhiều' })).toEqual({
      a: 'form.needed',
      b: 'form.notNumber',
      c: 'form.needed',
    })
    expect(checkAnswers(questions, { a: 'Lan', b: '1,5 triệu', c: true })).toEqual({})
  })
})
