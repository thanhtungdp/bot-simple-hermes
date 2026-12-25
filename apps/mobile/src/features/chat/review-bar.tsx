import { api } from '@simple/chat-core'
import type { Message } from '@simple/contracts'
import { useState } from 'react'
import { View } from 'react-native'
import { useAct } from '../../lib/act'
import { useTask } from '../../lib/use-task'
import { useChat, useEngine } from '../../state/chat'
import { useLocale } from '../../state/locale'
import { useMe } from '../../state/session'
import { makeStyles } from '../../state/theme'
import { Button } from '../../ui/button'
import { Field } from '../../ui/field'
import { Sheet } from '../../ui/sheet'
import { Txt } from '../../ui/text'

const useStyles = makeStyles((look) => ({
  bar: { marginTop: 8, paddingTop: 8, gap: 8, borderTopWidth: 1, borderColor: look.line },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  form: { padding: 22, gap: 14 },
}))

/** Tình trạng duyệt file của bot, nằm ngay dưới file. Trả lại thì phải nói sửa gì. */
export function ReviewBar({ message }: { message: Message }) {
  const { t } = useLocale()
  const me = useMe()
  const engine = useEngine()
  const act = useAct()
  const styles = useStyles()
  const { busy, run } = useTask()
  const [returning, setReturning] = useState(false)
  const [note, setNote] = useState('')
  const { id, review, sender, runId, conversationId } = message
  const approver = useChat(
    (state) => state.agents.find((agent) => agent.id === sender.id)?.approver ?? 'managers',
  )
  const requestedBy = useChat(
    (state) => state.runs[conversationId]?.find((item) => item.id === runId)?.requestedBy,
  )
  if (!review) return null
  const send = (body: { approve: boolean; note?: string }) =>
    run(() =>
      act(async () => {
        const saved = await api.reviewFiles(id, body)
        setReturning(false)
        if (!saved.review) return
        const event = {
          type: 'review',
          conversationId,
          messageId: id,
          review: saved.review,
        } as const
        engine.receiveReview(event)
        await engine.loadApprovals()
      }),
    )
  if (review.status !== 'waiting') {
    const key = review.status === 'approved' ? 'review.approved' : 'review.returned'
    return (
      <View style={styles.bar}>
        <Txt size={14} weight={600} tone="accent">
          {t(key, { name: review.by ?? '' })}
        </Txt>
      </View>
    )
  }
  const canDecide =
    me.permissions.includes('approvals.decide') ||
    (approver === 'requester' && requestedBy === me.id)
  return (
    <View style={styles.bar}>
      <Txt size={14} weight={600} tone={canDecide ? 'ink' : 'muted'}>
        {t(canDecide ? 'review.waiting' : 'review.waitingManager')}
      </Txt>
      {canDecide && (
        <View style={styles.row}>
          <Button small icon="check" loading={busy} onPress={() => send({ approve: true })}>
            {t('review.approve')}
          </Button>
          <Button small variant="secondary" icon="pencil" onPress={() => setReturning(true)}>
            {t('review.return')}
          </Button>
        </View>
      )}
      {returning && (
        <Sheet onClose={() => setReturning(false)}>
          <View style={styles.form}>
            <Field label={t('review.returnWhat')} value={note} onChangeText={setNote} autoFocus />
            <Button
              loading={busy}
              disabled={!note.trim()}
              onPress={() => send({ approve: false, note: note.trim() })}
            >
              {t('review.returnSend')}
            </Button>
          </View>
        </Sheet>
      )}
    </View>
  )
}
