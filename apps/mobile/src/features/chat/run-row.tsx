import { useRecyclingState } from '@legendapp/list/react-native'
import { api, isAsking, isWorking, moodOf, runLabel } from '@simple/chat-core'
import type { Run, RunStep } from '@simple/contracts'
import { ActivityIndicator, View } from 'react-native'
import { useAct } from '../../lib/act'
import { useAgentLook } from '../../lib/use-activity'
import { useChat, useEngine } from '../../state/chat'
import { useLocale } from '../../state/locale'
import { useMe } from '../../state/session'
import { makeStyles, useLook } from '../../state/theme'
import { Button } from '../../ui/button'
import { Dots } from '../../ui/dots'
import { Icon } from '../../ui/icon'
import { Press } from '../../ui/press'
import { Txt } from '../../ui/text'
import { ApprovalCard } from './approval-card'
import { SenderFace, TheirRow } from './bubble'
import { BotText } from './message-text'

const useStyles = makeStyles((look) => ({
  line: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  steps: { gap: 6, paddingBottom: 4 },
  step: { flexDirection: 'row', gap: 8, alignItems: 'flex-start' },
  toggle: { minHeight: 34, flexDirection: 'row', alignItems: 'center', gap: 4 },
  live: { marginTop: 4, paddingTop: 8, borderTopWidth: 1, borderColor: look.line },
  actions: { marginTop: 8, alignItems: 'flex-start' },
}))

function StepIcon({ status }: { status: RunStep['status'] }) {
  const { accent, danger } = useLook()
  if (status === 'running') return <ActivityIndicator size={16} color={accent} />
  const failed = status === 'failed'
  return <Icon name={failed ? 'alert' : 'check'} size={16} color={failed ? danger : accent} />
}

/** Các bước bot đã làm. Luôn gập sẵn, kể cả lúc đang làm: ai cần xem thì bấm mở. */
export function RunSteps({ steps }: { steps: RunStep[] }) {
  const { t } = useLocale()
  const { accent } = useLook()
  const styles = useStyles()
  const [open, setOpen] = useRecyclingState(false)
  if (steps.length === 0) return null
  return (
    <View>
      <Press
        accessibilityState={{ expanded: open }}
        onPress={() => setOpen(!open)}
        style={styles.toggle}
      >
        <Txt size={14} weight={600} tone="accent">
          {t('run.steps', { count: steps.length })}
        </Txt>
        <Icon name={open ? 'chevronUp' : 'chevronDown'} size={16} color={accent} />
      </Press>
      {open && (
        <View style={styles.steps}>
          {steps.map((step) => (
            <View key={step.id} style={styles.step}>
              <View style={{ paddingTop: 2 }}>
                <StepIcon status={step.status} />
              </View>
              <View style={{ flex: 1 }}>
                <Txt size={14}>{step.label}</Txt>
                {step.detail && (
                  <Txt size={13} tone="muted" numberOfLines={4}>
                    {step.detail}
                  </Txt>
                )}
              </View>
            </View>
          ))}
        </View>
      )}
    </View>
  )
}

/** Việc bot đang làm, đã dừng hoặc bị lỗi. */
export function RunRow({ run, showName }: { run: Run; showName: boolean }) {
  const { t } = useLocale()
  const me = useMe()
  const engine = useEngine()
  const act = useAct()
  const { danger, paper } = useLook()
  const styles = useStyles()
  const agent = useAgentLook(run.conversationId, run.agentId)
  const live = useChat((state) => state.live[run.id])
  const failed = run.status === 'failed'
  const ended = failed || run.status === 'stopped'
  // Chế độ làm việc có nút dừng ở ô nhập, trừ lúc bot đang chờ trả lời.
  const stoppable = !ended && (!paper || run.status === 'waiting')
  const update = (task: () => Promise<Run>) => act(async () => engine.receiveRun(await task()))
  const sender = { agent, name: agent?.name ?? '', mood: moodOf(run, Boolean(live?.text)) }
  if (run.approval && isAsking(run)) {
    return (
      <TheirRow {...sender} mood="ask" head={showName} full>
        <ApprovalCard run={run} approval={run.approval} />
      </TheirRow>
    )
  }
  return (
    <TheirRow {...sender} head={showName} full>
      <View style={styles.line} accessibilityLiveRegion="polite">
        {!showName && <SenderFace {...sender} />}
        {failed && <Icon name="alert" size={16} color={danger} />}
        <Txt weight={600} tone={failed ? 'danger' : 'ink'}>
          {t(runLabel(run))}
        </Txt>
        {isWorking(run) && <Dots />}
      </View>
      {run.error && <Txt size={15}>{run.error}</Txt>}
      <RunSteps steps={run.steps} />
      {live?.text ? (
        <View style={styles.live}>
          <BotText text={live.start > 0 ? `… ${live.text}` : live.text} live />
        </View>
      ) : null}
      {run.approval && <ApprovalCard key={run.approval.id} run={run} approval={run.approval} />}
      <View style={styles.actions}>
        {ended && run.requestedBy === me.id && (
          <Button
            small
            variant="secondary"
            icon="retry"
            onPress={() => update(() => api.retryRun(run.id))}
          >
            {t('run.retry')}
          </Button>
        )}
        {stoppable && (
          <Button
            small
            variant="secondary"
            icon="stop"
            onPress={() => update(() => api.stopRun(run.id))}
          >
            {t('run.stop')}
          </Button>
        )}
      </View>
    </TheirRow>
  )
}
