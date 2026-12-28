import { moodOf, runLabel, type ThreadSummary } from '@simple/chat-core'
import type { Message } from '@simple/contracts'
import { previewOf, shortTime } from '@simple/i18n'
import { useGo } from '../../lib/go'
import { useAgentLook } from '../../lib/use-activity'
import { useChat } from '../../state/chat'
import { useLocale } from '../../state/locale'
import { makeStyles, useLook } from '../../state/theme'
import { BotFace, PersonFace } from '../../ui/faces'
import { Icon } from '../../ui/icon'
import { Press } from '../../ui/press'
import { Txt } from '../../ui/text'

const useStyles = makeStyles((look) => ({
  link: {
    marginTop: 4,
    minHeight: 44,
    maxWidth: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingLeft: 8,
    paddingRight: 12,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: look.line,
    backgroundColor: look.surface,
  },
  activity: {
    alignSelf: 'center',
    maxWidth: '92%',
    minHeight: 36,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    borderRadius: 18,
    backgroundColor: look.surface,
  },
  shrink: { flexShrink: 1 },
}))

/** Dưới tin đã có trả lời: mở luồng trả lời, kèm tình hình bot đang làm tới đâu. */
export function ThreadLink({ message, thread }: { message: Message; thread: ThreadSummary }) {
  const { t, locale } = useLocale()
  const go = useGo()
  const styles = useStyles()
  const { count, last, run } = thread
  const agentId = run?.agentId ?? (last?.sender.kind === 'agent' ? last.sender.id : null)
  const agent = useAgentLook(message.conversationId, agentId)
  if (count === 0 && !run) return null
  return (
    <Press onPress={() => go.thread(message.conversationId, message.id)} style={styles.link}>
      {agent ? (
        <BotFace
          color={agent.color}
          shape={agent.shape}
          avatar={agent.avatar}
          mood={moodOf(run)}
          size={26}
        />
      ) : (
        last && <PersonFace id={last.sender.id} name={last.sender.name} size={26} />
      )}
      <Txt size={13} weight={600} tone="accent">
        {count > 0 ? t('thread.count', { count }) : agent?.name}
      </Txt>
      <Txt
        size={13}
        tone={run?.status === 'failed' ? 'danger' : 'muted'}
        numberOfLines={1}
        style={styles.shrink}
      >
        {run ? t(runLabel(run)) : last && previewOf(last, t)}
      </Txt>
      {last && !run && (
        <Txt size={12} tone="muted">
          {shortTime(last.createdAt, locale)}
        </Txt>
      )}
    </Press>
  )
}

export function ActivityRow({ threadId, message }: { threadId: string; message: Message }) {
  const { t } = useLocale()
  const go = useGo()
  const { muted } = useLook()
  const styles = useStyles()
  const { name } = message.sender
  const root = useChat((state) =>
    state.messages[message.conversationId]?.find((item) => item.id === threadId),
  )
  const title = root && (root.erased ? t('message.erased') : previewOf(root, t))
  return (
    <Press onPress={() => go.thread(message.conversationId, threadId)} style={styles.activity}>
      <Icon name="thread" size={14} color={muted} />
      <Txt size={13} tone="muted" numberOfLines={1} style={styles.shrink}>
        {title ? t('thread.activity', { name, title }) : t('thread.activityOld', { name })}
      </Txt>
    </Press>
  )
}
