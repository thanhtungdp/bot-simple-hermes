import type { Approval } from '@simple/contracts'
import type { MessageKey } from '@simple/i18n'
import { Button, TextField, toast } from '@simple/ui-web'
import { type FormEvent, useState } from 'react'
import { useEngine } from '../../app/chat-provider'
import { useLocale } from '../../app/locale'
import { useMe } from '../../app/session'
import { api } from '../../lib/api'
import { describeError } from '../../lib/describe-error'
import { useTask } from '../../lib/use-task'

const CHOICES: Record<string, MessageKey> = {
  once: 'approval.once',
  session: 'approval.session',
  always: 'approval.always',
  deny: 'approval.deny',
}

export function ApprovalCard({ approval }: { approval: Approval }) {
  const { t } = useLocale()
  const engine = useEngine()
  const canDecide = useMe().permissions.includes('approvals.decide')
  const [answer, setAnswer] = useState('')
  const { busy, run } = useTask()

  const decide = (decision: string) =>
    run(async () => {
      try {
        engine.receiveRun(await api.decide(approval.id, decision))
      } catch (error) {
        toast(describeError(t, error))
      }
    })
  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (answer.trim()) void decide(answer.trim())
  }

  const isQuestion = approval.kind === 'question'
  return (
    <div className="mt-2 flex flex-col gap-3 rounded-2xl border-2 border-accent bg-surface p-4 text-ink">
      <div>
        <p className="text-[13px] font-semibold text-accent">
          {t(isQuestion ? 'approval.question' : 'approval.title')}
        </p>
        <p className="font-semibold">{approval.title}</p>
      </div>
      {approval.detail && (
        <pre className="max-h-40 overflow-auto rounded-xl bg-secondary p-3 font-mono text-[13px] whitespace-pre-wrap wrap-anywhere">
          {approval.detail}
        </pre>
      )}
      {canDecide && approval.choices.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {approval.choices.map((choice, index) => {
            const label = isQuestion ? undefined : CHOICES[choice]
            return (
              <Button
                key={choice}
                variant={index === 0 ? 'primary' : 'secondary'}
                disabled={busy}
                onClick={() => decide(choice)}
              >
                {label ? t(label) : choice}
              </Button>
            )
          })}
        </div>
      )}
      {canDecide && approval.choices.length === 0 && (
        <form onSubmit={submit} className="flex flex-col gap-2">
          <TextField label={t('approval.answer')} value={answer} onChange={setAnswer} />
          <Button type="submit" loading={busy} disabled={!answer.trim()}>
            {t('chat.send')}
          </Button>
        </form>
      )}
    </div>
  )
}
