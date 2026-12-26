import {
  type Answers,
  ApiError,
  checkAnswers,
  describeError,
  formApi,
  refusedAnswers,
} from '@simple/chat-core'
import type { PublicForm } from '@simple/contracts'
import { Button, Icon, Spinner } from '@simple/ui-web'
import { type FormEvent, useCallback, useEffect, useRef, useState } from 'react'
import { useParams } from 'react-router'
import { useLocale } from '../../app/locale'
import { useTask } from '../../lib/use-task'
import { AuthLayout } from '../auth/auth-layout'
import { AnswerField } from './answer-field'

function Questions(props: { token: string; form: PublicForm; onSent: (thanks: string) => void }) {
  const { t } = useLocale()
  const { token, form, onSent } = props
  const [answers, setAnswers] = useState<Answers>({})
  const [problems, setProblems] = useState<Record<string, string>>({})
  const [website, setWebsite] = useState('')
  const [key] = useState(() => crypto.randomUUID())
  const list = useRef<HTMLDivElement>(null)
  const { busy, error, run } = useTask()

  const show = (found: Record<string, string>) => {
    setProblems(found)
    const first = form.questions.findIndex(({ id }) => found[id])
    list.current?.children[first]?.scrollIntoView({ block: 'center', behavior: 'smooth' })
  }
  const submit = (event: FormEvent) => {
    event.preventDefault()
    const found = Object.entries(checkAnswers(form.questions, answers))
    show(Object.fromEntries(found.map(([id, message]) => [id, t(message)])))
    if (found.length > 0) return
    void run(async () => {
      const filled = Object.entries(answers).filter(([, value]) => value !== '')
      const body = { answers: Object.fromEntries(filled), ...(website && { website }) }
      try {
        onSent((await formApi.submit(token, body, key)).thanks)
      } catch (failure) {
        show(refusedAnswers(failure))
        throw failure
      }
    })
  }
  const wrong = Object.keys(problems).length > 0
  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-6">
      <div ref={list} className="flex flex-col gap-5">
        {form.questions.map((question) => (
          <AnswerField
            key={question.id}
            question={question}
            value={answers[question.id]}
            error={problems[question.id]}
            onChange={(value) => {
              setAnswers({ ...answers, [question.id]: value })
              const { [question.id]: _, ...rest } = problems
              setProblems(rest)
            }}
          />
        ))}
      </div>
      {/* Ô bẫy cho máy gửi rác. Người thật không thấy và phím Tab không tới. */}
      <input
        name="website"
        value={website}
        onChange={(event) => setWebsite(event.target.value)}
        tabIndex={-1}
        autoComplete="off"
        aria-hidden="true"
        className="pointer-events-none absolute size-px opacity-0"
      />
      {(wrong || error !== undefined) && (
        <p role="alert" className="text-danger">
          {wrong ? t('form.fix') : describeError(t, error)}
        </p>
      )}
      <Button type="submit" loading={busy} className="self-start">
        {t('form.submit')}
      </Button>
    </form>
  )
}

/** Trang cho người có đường dẫn, không cần tài khoản. */
export default function FormPage() {
  const { t } = useLocale()
  const { token = '' } = useParams()
  const [form, setForm] = useState<PublicForm>()
  const [error, setError] = useState<unknown>()
  const [thanks, setThanks] = useState<string>()
  const load = useCallback(() => {
    setError(undefined)
    formApi.open(token).then(setForm, setError)
  }, [token])
  useEffect(load, [load])
  useEffect(() => {
    if (form) document.title = form.title
  }, [form])

  if (error instanceof ApiError && error.status === 404) {
    return (
      <AuthLayout title={t('form.gone')}>
        <p className="text-muted">{t('form.goneHint')}</p>
      </AuthLayout>
    )
  }
  if (error !== undefined) {
    return (
      <AuthLayout title={t('form.title')}>
        <p className="mb-5 text-danger">{describeError(t, error)}</p>
        <Button onClick={load}>{t('form.retry')}</Button>
      </AuthLayout>
    )
  }
  if (!form) {
    return (
      <div className="grid h-full place-items-center text-accent">
        <Spinner size={32} />
      </div>
    )
  }
  if (thanks !== undefined) {
    return (
      <AuthLayout wide title={form.title}>
        <div role="status" className="flex flex-col items-start gap-5">
          <span className="text-accent">
            <Icon name="check" size={40} />
          </span>
          <p className="text-lg whitespace-pre-line">{thanks || t('form.sent')}</p>
          <Button variant="secondary" onClick={() => setThanks(undefined)}>
            {t('form.again')}
          </Button>
        </div>
      </AuthLayout>
    )
  }
  return (
    <AuthLayout wide title={form.title} lead={form.intro}>
      <Questions token={token} form={form} onSent={setThanks} />
    </AuthLayout>
  )
}
