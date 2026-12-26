import { api } from '@simple/chat-core'
import type { Approval, Run } from '@simple/contracts'
import type { MessageKey } from '@simple/i18n'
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
import { Txt } from '../../ui/text'

const CHOICES: Record<string, MessageKey> = {
  once: 'approval.once',
  session: 'approval.session',
  always: 'approval.always',
  deny: 'approval.deny',
}

const useStyles = makeStyles((look) => ({
  card: {
    marginTop: 8,
    padding: 14,
    gap: 12,
    borderRadius: 18,
    borderWidth: 2,
    borderColor: look.accent,
    backgroundColor: look.surface,
  },
  command: { borderRadius: 12, padding: 12, backgroundColor: look.secondary },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
}))

/** Người giao việc trả lời câu hỏi. Lệnh rủi ro thì tùy bot, giống cách máy chủ kiểm tra. */
export function ApprovalCard({ run, approval }: { run: Run; approval: Approval }) {
  const { t } = useLocale()
  const me = useMe()
  const engine = useEngine()
  const act = useAct()
  const styles = useStyles()
  const { busy, run: once } = useTask()
  const [answer, setAnswer] = useState('')
  const byManagers = useChat(
    (state) => state.agents.find(({ id }) => id === run.agentId)?.approver !== 'requester',
  )
  const isQuestion = approval.kind === 'question'
  const manager = me.permissions.includes('approvals.decide')
  const rows = approval.kind === 'rows'
  const waitsForManager = rows || (!isQuestion && byManagers)
  const mine = run.requestedBy === me.id
  // Xin đọc thêm dòng thì người hỏi không tự duyệt cho mình.
  const canDecide = rows ? manager && !mine : manager || (mine && !waitsForManager)
  const decide = (decision: string) =>
    once(() => act(async () => engine.receiveRun(await api.decide(approval.id, decision))))
  // "Luôn duyệt" có hiệu lực với mọi người dùng bot, nên chỉ quản trị chọn được.
  const choices = approval.choices.filter((choice) => isQuestion || manager || choice !== 'always')
  return (
    <View style={styles.card}>
      <View>
        <Txt size={14} weight={600} tone="accent">
          {t(isQuestion ? 'approval.question' : 'approval.title')}
        </Txt>
        <Txt weight={600}>{approval.title}</Txt>
      </View>
      {approval.detail && (
        <View style={styles.command}>
          <Txt size={14}>{approval.detail}</Txt>
        </View>
      )}
      {!canDecide && (
        <Txt size={14} tone="muted">
          {t(waitsForManager ? 'approval.waitManager' : 'approval.waitRequester')}
        </Txt>
      )}
      {canDecide && approval.choices.length === 0 && (
        <>
          <Field label={t('approval.answer')} value={answer} onChangeText={setAnswer} />
          <Button loading={busy} disabled={!answer.trim()} onPress={() => decide(answer.trim())}>
            {t('chat.send')}
          </Button>
        </>
      )}
      {canDecide && choices.length > 0 && (
        <View style={styles.row}>
          {choices.map((choice, index) => {
            const label = isQuestion ? undefined : CHOICES[choice]
            return (
              <Button
                key={choice}
                small
                variant={index === 0 ? 'primary' : 'secondary'}
                disabled={busy}
                onPress={() => decide(choice)}
              >
                {label ? t(label) : choice}
              </Button>
            )
          })}
        </View>
      )}
    </View>
  )
}
