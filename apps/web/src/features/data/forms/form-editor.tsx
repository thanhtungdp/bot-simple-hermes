import { describeError, fieldOption, formApi, formFields, freshQuestion } from '@simple/chat-core'
import type { Form, FormQuestion, NewForm, Table } from '@simple/contracts'
import {
  Button,
  Dialog,
  Icon,
  PopupButton,
  PopupItem,
  TextArea,
  TextField,
  toast,
} from '@simple/ui-web'
import { type FormEvent, useState } from 'react'
import { useLocale } from '../../../app/locale'
import { useTask } from '../../../lib/use-task'
import { FormLink } from './form-link'
import { QuestionRow } from './question-row'

export function FormEditor(props: {
  table: Table
  start: NewForm
  /** Trống là biểu mẫu chưa lưu. */
  saved: Form | undefined
  onSaved: (form: Form) => void
  onDeleted: () => void
  onNotify: () => void
}) {
  const { t } = useLocale()
  const { table, start, saved } = props
  const fields = formFields(table.fields)
  // Câu hỏi của cột đã xóa thì bỏ luôn, lưu lại là sạch.
  const [draft, setDraft] = useState<NewForm>(() => ({
    title: start.title,
    intro: start.intro,
    thanks: start.thanks,
    questions: start.questions.filter((item) => fields.some(({ id }) => id === item.field)),
  }))
  const [opened, setOpened] = useState<string>()
  const [asking, setAsking] = useState(false)
  const { busy, error, run } = useTask()
  const { questions } = draft
  const change = (part: Partial<NewForm>) => setDraft({ ...draft, ...part })
  const edit = (index: number, part: Partial<FormQuestion>) =>
    change({ questions: questions.map((item, at) => (at === index ? { ...item, ...part } : item)) })
  const move = (index: number, to: number) => {
    const item = questions[index]
    if (item) change({ questions: questions.toSpliced(index, 1).toSpliced(to, 0, item) })
  }
  const unused = fields.filter(({ id }) => !questions.some(({ field }) => field === id))

  const save = (event: FormEvent) => {
    event.preventDefault()
    void run(async () => {
      const form = saved
        ? await formApi.update(saved.id, draft)
        : await formApi.create(table.id, draft)
      toast(t('form.saved'))
      props.onSaved(form)
    })
  }
  return (
    <form onSubmit={save} className="flex flex-col gap-5">
      {saved && <FormLink form={saved} />}
      <TextField
        label={t('form.name')}
        value={draft.title}
        onChange={(title) => change({ title })}
        maxLength={120}
      />
      <TextArea
        short
        label={t('form.intro')}
        value={draft.intro}
        onChange={(intro) => change({ intro })}
        maxLength={1000}
      />
      <section>
        <h3 className="mb-1.5 text-sm font-semibold">{t('form.questions')}</h3>
        <ul className="flex flex-col gap-2">
          {questions.map((question, index) => {
            const field = fields.find(({ id }) => id === question.field)
            return (
              field && (
                <QuestionRow
                  key={field.id}
                  field={field}
                  question={question}
                  opened={opened === field.id}
                  onOpen={() => setOpened(opened === field.id ? undefined : field.id)}
                  onChange={(part) => edit(index, part)}
                  onUp={index > 0 ? () => move(index, index - 1) : undefined}
                  onDown={index < questions.length - 1 ? () => move(index, index + 1) : undefined}
                  onDrop={() => change({ questions: questions.toSpliced(index, 1) })}
                />
              )
            )
          })}
        </ul>
        {unused.length > 0 && (
          <PopupButton
            label={t('form.addQuestion')}
            className="w-64"
            trigger={
              <Button variant="secondary" icon="plus" className="mt-3 self-start">
                {t('form.addQuestion')}
              </Button>
            }
          >
            {(close) =>
              unused.map((field) => (
                <PopupItem
                  key={field.id}
                  leading={<Icon name={fieldOption(field).icon} size={20} />}
                  onClick={() => {
                    close()
                    change({ questions: [...questions, freshQuestion(field)] })
                  }}
                >
                  {field.name}
                </PopupItem>
              ))
            }
          </PopupButton>
        )}
      </section>
      <TextArea
        short
        label={t('form.thanks')}
        value={draft.thanks}
        placeholder={t('form.sent')}
        onChange={(thanks) => change({ thanks })}
        maxLength={500}
      />
      {error !== undefined && <p className="text-danger">{describeError(t, error)}</p>}
      <Button
        type="submit"
        className="self-start"
        loading={busy}
        disabled={!draft.title.trim() || questions.length === 0}
      >
        {t(saved ? 'common.save' : 'form.new')}
      </Button>
      {saved && (
        <div className="flex flex-col items-start">
          <Button variant="quiet" icon="bolt" onClick={props.onNotify}>
            {t('form.notify')}
          </Button>
          <Button variant="quiet" className="text-danger" onClick={() => setAsking(true)}>
            {t('form.delete')}
          </Button>
          <Dialog
            open={asking}
            title={t('form.delete')}
            onClose={() => setAsking(false)}
            closeLabel={t('common.close')}
          >
            <p className="mb-5">{t('form.deleteAsk', { name: saved.title })}</p>
            <Button
              variant="danger"
              loading={busy}
              onClick={() =>
                void run(async () => {
                  await formApi.remove(saved.id)
                  props.onDeleted()
                })
              }
            >
              {t('form.delete')}
            </Button>
          </Dialog>
        </div>
      )}
    </form>
  )
}
