import type { PendingMessage, TimelineItem } from '@simple/chat-core'
import { clockTime, dayLabel } from '@simple/i18n'
import { memo } from 'react'
import { View } from 'react-native'
import { useAgentLook } from '../../lib/use-activity'
import { useEngine } from '../../state/chat'
import { useLocale } from '../../state/locale'
import { useMe } from '../../state/session'
import { makeStyles, useLook } from '../../state/theme'
import { Button } from '../../ui/button'
import { Icon } from '../../ui/icon'
import { Txt } from '../../ui/text'
import { MessageFiles, PendingFiles } from '../files/message-files'
import { ForwardedBotText, ForwardedFrom } from '../forward/forwarded-from'
import { MyRow, TheirRow } from './bubble'
import { MessageGestures } from './message-gestures'
import { BotText, PlainText } from './message-text'
import { PendingQuote, QuoteBlock } from './quote'
import { ReactionChips } from './reactions'
import { ReviewBar } from './review-bar'
import { RunRow, RunSteps } from './run-row'
import { ActivityRow, ThreadLink } from './thread-link'

const useStyles = makeStyles((look) => ({
  day: {
    alignSelf: 'center',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 3,
    marginVertical: 6,
    backgroundColor: look.surface,
  },
  time: { alignSelf: 'flex-end', marginTop: 2, opacity: 0.65 },
  /** Nằm đè vào khoảng trống cuối câu, nên tin ngắn chỉ có một dòng. */
  inline: { position: 'absolute', right: 12, bottom: 7, opacity: 0.65 },
  stamp: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  state: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 4, paddingTop: 3 },
  text: { flexDirection: 'column' },
}))

/** Khoảng trắng không ngắt, rộng bằng chỗ của giờ. */
const TAIL = `  ${'\u00A0'.repeat(11)}`
/** Tin của mình có thêm dấu đang gửi hoặc đã gửi. */
const MY_TAIL = `${TAIL}${'\u00A0'.repeat(4)}`

/** Giờ gửi. Tin chờ gửi và tin đã gửi rộng cao y nhau, nên lúc máy chủ nhận không bị nhích chỗ. */
function Stamp(props: { at: string; inline: boolean; color: string; state?: 'clock' | 'check' }) {
  const { t, locale } = useLocale()
  const styles = useStyles()
  const { at, inline, color, state } = props
  return (
    <View
      accessible
      accessibilityLabel={`${clockTime(at, locale)}${state === 'clock' ? `, ${t('message.sending')}` : ''}`}
      style={[inline ? styles.inline : styles.time, styles.stamp]}
    >
      <Txt size={11.5} style={{ color }}>
        {clockTime(at, locale)}
      </Txt>
      {state && <Icon name={state} size={13} color={color} />}
    </View>
  )
}

type MessageItem = Extract<TimelineItem, { type: 'message' }>

function MessageRow({ item, showNames }: { item: MessageItem; showNames: boolean }) {
  const { t } = useLocale()
  const me = useMe()
  const look = useLook()
  const { message, run, first, thread } = item
  const { sender, files, text, erased } = message
  const agent = useAgentLook(message.conversationId, sender.kind === 'agent' ? sender.id : null)
  const mine = sender.id === me.id
  const bot = sender.kind === 'agent'
  const color = mine ? look.bubbleMeInk : look.ink
  const extra = files.length > 0 || Boolean(message.review)
  // Bot viết theo kiểu định dạng riêng, chuyển tiếp rồi vẫn phải hiện đúng bảng và danh sách.
  const byBot = message.forwardedFrom?.kind === 'agent'
  const inline = !bot && !byBot && !extra && !erased && text !== ''
  const footer = (
    <>
      <ReactionChips message={message} />
      {thread && <ThreadLink message={message} thread={thread} />}
    </>
  )
  const body = (
    <>
      <ForwardedFrom from={message.forwardedFrom} color={color} />
      <QuoteBlock message={message} mine={mine} />
      {run && <RunSteps steps={run.steps} />}
      {mine && files.length > 0 && <MessageFiles message={message} mine />}
      {erased && (
        <Txt style={{ color, opacity: 0.7, fontStyle: 'italic' }}>{t('message.erased')}</Txt>
      )}
      {text !== '' &&
        (byBot && mine ? (
          <ForwardedBotText text={text} />
        ) : bot || byBot ? (
          <BotText text={text} />
        ) : (
          <PlainText
            text={text}
            mentions={message.mentions}
            mine={mine}
            tail={inline ? (mine ? MY_TAIL : TAIL) : ''}
          />
        ))}
      {!mine && files.length > 0 && (
        <View style={text ? { marginTop: 8 } : undefined}>
          <MessageFiles message={message} mine={false} />
        </View>
      )}
      <ReviewBar message={message} />
      <Stamp
        at={message.createdAt}
        inline={inline}
        color={color}
        {...(mine && { state: 'check' })}
      />
    </>
  )
  const row = mine ? (
    <MyRow footer={footer}>{body}</MyRow>
  ) : (
    <TheirRow
      agent={agent}
      name={sender.name}
      senderId={sender.kind === 'user' ? sender.id : null}
      head={first && (showNames || (look.paper && bot))}
      full={(bot || byBot) && /```|\n\s*\|/.test(text)}
      footer={footer}
    >
      {body}
    </TheirRow>
  )
  if (erased) return row
  return (
    <MessageGestures message={message} canThread={Boolean(thread)}>
      {row}
    </MessageGestures>
  )
}

function PendingRow({ message }: { message: PendingMessage }) {
  const { t } = useLocale()
  const engine = useEngine()
  const { bubbleMeInk } = useLook()
  const styles = useStyles()
  const { clientId, reason, replyTo, files, text, createdAt } = message
  const failed = message.state === 'failed'
  const inline = files.length === 0
  return (
    <MyRow
      footer={
        failed && (
          <View style={styles.state}>
            <Txt size={13} weight={600} tone="danger">
              {reason || t('message.failed')}
            </Txt>
            <Button small variant="quiet" onPress={() => engine.outbox.retry(clientId)}>
              {t('common.retry')}
            </Button>
            <Button small variant="quiet" onPress={() => engine.outbox.discard(clientId)}>
              {t('common.delete')}
            </Button>
          </View>
        )
      }
    >
      {replyTo && <PendingQuote quote={replyTo} />}
      {files.length > 0 && <PendingFiles files={files} />}
      {text !== '' && <PlainText text={text} mine tail={inline ? MY_TAIL : ''} />}
      <Stamp at={createdAt} inline={inline} color={bubbleMeInk} state="clock" />
    </MyRow>
  )
}

interface RowProps {
  item: TimelineItem
  showNames: boolean
}

/** Danh sách được dựng lại mỗi khi có tin mới, nên so nội dung thay vì so đối tượng bọc ngoài. */
export function sameItem(a: TimelineItem, b: TimelineItem): boolean {
  if (a.key !== b.key) return false
  if (a.type === 'message' && b.type === 'message') {
    return (
      a.message === b.message &&
      a.run === b.run &&
      a.first === b.first &&
      a.thread?.count === b.thread?.count &&
      a.thread?.last === b.thread?.last &&
      a.thread?.run === b.thread?.run
    )
  }
  if (a.type === 'run' && b.type === 'run') return a.run === b.run
  if (a.type === 'pending' && b.type === 'pending') {
    return a.message === b.message && a.first === b.first
  }
  return a.type === b.type
}

export const TimelineRow = memo(
  function TimelineRow({ item, showNames }: RowProps) {
    const { locale } = useLocale()
    const styles = useStyles()
    if (item.type === 'day') {
      return (
        <View style={styles.day}>
          <Txt size={12} weight={600} tone="muted">
            {dayLabel(item.at, locale)}
          </Txt>
        </View>
      )
    }
    if (item.type === 'run') return <RunRow run={item.run} showName={showNames} />
    if (item.type === 'pending') return <PendingRow message={item.message} />
    if (item.type === 'activity') {
      return <ActivityRow threadId={item.threadId} message={item.message} />
    }
    return <MessageRow item={item} showNames={showNames} />
  },
  (a, b) => a.showNames === b.showNames && sameItem(a.item, b.item),
)
