import { isGone } from '@simple/chat-core'
import type { Message, Quote } from '@simple/contracts'
import { previewOf } from '@simple/i18n'
import { View } from 'react-native'
import Animated, { FadeInDown } from 'react-native-reanimated'
import { useGo } from '../../lib/go'
import { useChat, useEngine } from '../../state/chat'
import { useLocale } from '../../state/locale'
import { useMe } from '../../state/session'
import { makeStyles, useLook } from '../../state/theme'
import { IconButton } from '../../ui/button'
import { Icon } from '../../ui/icon'
import { Press } from '../../ui/press'
import { Txt } from '../../ui/text'

const useStyles = makeStyles((look) => ({
  block: {
    borderRadius: 10,
    borderLeftWidth: 3,
    paddingVertical: 4,
    paddingLeft: 8,
    paddingRight: 10,
    marginBottom: 5,
    borderColor: look.accent,
    backgroundColor: look.fileThem,
  },
  mine: { borderColor: look.bubbleMeInk, backgroundColor: look.fileMe },
  strip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 6,
    paddingLeft: 14,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: look.line,
    backgroundColor: look.surface,
  },
}))

function useQuoteText(quote: Quote): string {
  const { t } = useLocale()
  return isGone(quote) ? t('message.erased') : previewOf(quote, t)
}

function QuoteBody({ quote, mine }: { quote: Quote; mine: boolean }) {
  const { t } = useLocale()
  const me = useMe()
  const styles = useStyles()
  return (
    <View style={[styles.block, mine && styles.mine]}>
      <Txt size={13} weight={600} numberOfLines={1}>
        {quote.sender.id === me.id ? t('chat.you') : quote.sender.name}
      </Txt>
      <Txt size={14} numberOfLines={2} style={{ opacity: 0.8 }}>
        {useQuoteText(quote)}
      </Txt>
    </View>
  )
}

/** Tin được trích dẫn, nằm trên đầu tin trả lời. Bấm vào thì về tin gốc. */
export function QuoteBlock({ message, mine }: { message: Message; mine: boolean }) {
  const { t } = useLocale()
  const go = useGo()
  const quote = message.replyTo
  // Tin gốc có thể nằm ở luồng khác. Chưa tải tới thì coi như ở cùng chỗ.
  const place = useChat(
    (state) =>
      state.messages[message.conversationId]?.find(({ id }) => id === quote?.id) ?? message,
  )
  if (!quote) return null
  return (
    <Press
      accessibilityLabel={t('quote.open', { name: quote.sender.name })}
      onPress={() => go.message(place, quote.seq)}
    >
      <QuoteBody quote={quote} mine={mine} />
    </Press>
  )
}

export const PendingQuote = ({ quote }: { quote: Quote }) => <QuoteBody quote={quote} mine />

/** Ngay trên ô nhập, cho biết đang trả lời tin nào. */
export function QuoteStrip({ draftKey }: { draftKey: string }) {
  const quote = useChat((state) => state.quotes[draftKey])
  return quote ? <Strip quote={quote} draftKey={draftKey} /> : null
}

function Strip({ quote, draftKey }: { quote: Quote; draftKey: string }) {
  const { t } = useLocale()
  const engine = useEngine()
  const me = useMe()
  const look = useLook()
  const styles = useStyles()
  const { sender } = quote
  return (
    <Animated.View entering={FadeInDown.duration(140)} style={styles.strip}>
      <Icon name="reply" size={20} color={look.accent} />
      <View style={{ flex: 1 }}>
        <Txt size={13} weight={600} tone="accent" numberOfLines={1}>
          {sender.id === me.id ? t('quote.self') : t('quote.replying', { name: sender.name })}
        </Txt>
        <Txt size={14} tone="muted" numberOfLines={1}>
          {useQuoteText(quote)}
        </Txt>
      </View>
      <IconButton
        icon="close"
        label={t('quote.cancel')}
        onPress={() => engine.drafts.setQuote(draftKey, null)}
      />
    </Animated.View>
  )
}
