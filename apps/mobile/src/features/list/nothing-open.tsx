import { BOT_COLORS } from '@simple/brand'
import { useEffect } from 'react'
import { StyleSheet, View } from 'react-native'
import { useGo } from '../../lib/go'
import { useChat, useEngine } from '../../state/chat'
import { useLocale } from '../../state/locale'
import { BotFace } from '../../ui/faces'
import { Txt } from '../../ui/text'
import { ChatWall } from '../../ui/wall'
import { useTab } from '../home/use-tab'

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 14, padding: 24 },
  text: { textAlign: 'center', maxWidth: 280 },
})

/** Khung bên phải khi chưa mở gì. Có cuộc trò chuyện đang dở thì mở tiếp luôn. */
export function NothingOpen() {
  const { t } = useLocale()
  const engine = useEngine()
  const go = useGo()
  const { last } = engine.trail
  const known = useChat((state) => state.conversations.some(({ id }) => id === last))
  // biome-ignore lint/correctness/useExhaustiveDependencies: chỉ mở lại một lần khi khung này hiện ra
  useEffect(() => {
    // Sơ đồ đang chiếm cả màn hình thì đừng mở chat chen vào.
    if (last && known && useTab.getState().tab !== 'chart') go.room(last)
  }, [])
  return (
    <ChatWall>
      <View style={styles.center}>
        <BotFace color={BOT_COLORS[4]} shape="round" size={88} />
        <Txt tone="muted" style={styles.text}>
          {t('chat.pick')}
        </Txt>
      </View>
    </ChatWall>
  )
}
