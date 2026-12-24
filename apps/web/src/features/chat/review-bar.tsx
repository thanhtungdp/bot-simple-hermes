import type { Message } from '@simple/contracts'
import { Button, Icon, TextField } from '@simple/ui-web'
import { type FormEvent, useState } from 'react'
import { useChat, useEngine } from '../../app/chat-provider'
import { useLocale } from '../../app/locale'
import { useMe } from '../../app/session'
import { api } from '../../lib/api'
import { describeError } from '../../lib/describe-error'
import { useTask } from '../../lib/use-task'
import { FormError } from '../auth/form-error'

/** Hai nút dưới file của bot. Trả lại thì phải nói sửa gì, bot sẽ làm lại ngay. */
export function ReviewButtons({ message }: { message: Message }) {
  const { t } = useLocale()
  const engine = useEngine()
  const { id, conversationId } = message
  const [returning, setReturning] = useState(false)
  const [note, setNote] = useState('')
  const { busy, error, run } = useTask()
  const send = (body: { approve: boolean; note?: string }) =>
    run(async () => {
      const { review } = await api.reviewFiles(id, body)
      if (review) engine.receiveReview({ type: 'review', conversationId, messageId: id, review })
      await engine.loadApprovals()
    })
  const submit = (event: FormEvent) => {
    event.preventDefault()
    void send({ approve: false, note: note.trim() })
  }
  const problem = <FormError message={error ? describeError(t, error) : undefined} />
  if (returning) {
    return (
      <form onSubmit={submit} className="flex flex-col gap-3">
        <TextField
          label={t('review.returnWhat')}
          value={note}
          onChange={setNote}
          maxLength={2000}
          autoFocus
        />
        {problem}
        <div className="flex flex-wrap gap-2">
          <Button type="submit" loading={busy} disabled={!note.trim()}>
            {t('review.returnSend')}
          </Button>
          <Button variant="quiet" onClick={() => setReturning(false)}>
            {t('common.cancel')}
          </Button>
        </div>
      </form>
    )
  }
  return (
    <div className="flex flex-col gap-3">
      {problem}
      <div className="flex flex-wrap gap-2">
        <Button icon="check" loading={busy} onClick={() => send({ approve: true })}>
          {t('review.approve')}
        </Button>
        <Button variant="secondary" icon="pencil" onClick={() => setReturning(true)}>
          {t('review.return')}
        </Button>
      </div>
    </div>
  )
}

/** Tình trạng duyệt nằm ngay dưới file trong khung chat. */
export function ReviewBar({ message }: { message: Message }) {
  const { t } = useLocale()
  const me = useMe()
  const { review, sender, runId, conversationId } = message
  const approver = useChat(
    (state) => state.agents.find(({ id }) => id === sender.id)?.approver ?? 'managers',
  )
  const requestedBy = useChat(
    (state) => state.runs[conversationId]?.find(({ id }) => id === runId)?.requestedBy,
  )
  if (!review) return null
  if (review.status !== 'waiting') {
    const approved = review.status === 'approved'
    return (
      <p className="mt-2 flex items-center gap-1.5 border-t border-line pt-2 text-[0.87em] font-semibold text-accent">
        <Icon name={approved ? 'check' : 'pencil'} size={16} />
        {t(approved ? 'review.approved' : 'review.returned', { name: review.by ?? '' })}
      </p>
    )
  }
  const canDecide =
    me.permissions.includes('approvals.decide') ||
    (approver === 'requester' && requestedBy === me.id)
  return (
    <div className="mt-2 border-t border-line pt-2">
      {canDecide ? (
        <>
          <p className="mb-2 text-[0.87em] font-semibold">{t('review.waiting')}</p>
          <ReviewButtons message={message} />
        </>
      ) : (
        <p className="flex items-center gap-1.5 text-[0.87em] text-muted">
          <Icon name="clock" size={16} />
          {t('review.waitingManager')}
        </p>
      )}
    </div>
  )
}
