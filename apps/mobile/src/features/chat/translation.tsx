import type { Message } from '@simple/contracts'
import { useEffect } from 'react'
import { View } from 'react-native'
import { useAct } from '../../lib/act'
import { useChat, useEngine } from '../../state/chat'
import { useLocale } from '../../state/locale'
import { useMe } from '../../state/session'
import { makeStyles } from '../../state/theme'
import { Txt } from '../../ui/text'

const useStyles = makeStyles((look) => ({
  box: { marginTop: 6, paddingTop: 6, borderTopWidth: 1, borderColor: look.line },
}))

/** Bản dịch nằm ngay dưới lời gốc. Khi cuộc trò chuyện bật dịch thì tự dịch tin đang hiện. */
export function Translation({ message, color }: { message: Message; color: string }) {
  const { t, locale } = useLocale()
  const me = useMe()
  const engine = useEngine()
  const act = useAct()
  const styles = useStyles()
  const text = useChat((state) => state.translations[`${message.id}:${locale}`])
  const auto = useChat((state) => state.autoTranslate.includes(message.conversationId))
  const wanted = auto && message.sender.id !== me.id && engine.translator.needs(message, locale)

  // biome-ignore lint/correctness/useExhaustiveDependencies: chỉ dịch lại khi đổi tin hoặc đổi tiếng
  useEffect(() => {
    if (!wanted) return
    void act(async () => {
      try {
        await engine.translator.translate(message, locale)
      } catch (error) {
        // Một tin hỏng thì các tin sau cũng hỏng, nên tắt luôn và nói lý do một lần.
        if (!engine.store.getState().autoTranslate.includes(message.conversationId)) return
        engine.translator.setAuto(message.conversationId, false)
        throw error
      }
    })
  }, [wanted, message, locale])

  if (text === undefined || text === message.text) return null
  return (
    <View style={styles.box} accessibilityLiveRegion="polite">
      <Txt size={12} style={{ color, opacity: 0.7 }}>
        {t(text === null ? 'translate.busy' : 'translate.done')}
      </Txt>
      {text !== null && <Txt style={{ color }}>{text}</Txt>}
    </View>
  )
}
