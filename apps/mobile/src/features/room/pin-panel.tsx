import { LegendList } from '@legendapp/list/react-native'
import { api, pinsOf } from '@simple/chat-core'
import type { BoardItem } from '@simple/contracts'
import { useEffect, useMemo, useState } from 'react'
import { BackHandler, Keyboard, Pressable, StyleSheet, View } from 'react-native'
import Animated, { FadeIn, FadeInUp, FadeOut } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useAct } from '../../lib/act'
import { useGo } from '../../lib/go'
import { useChat, useEngine } from '../../state/chat'
import { useLocale } from '../../state/locale'
import { useMe } from '../../state/session'
import { makeStyles, useLook } from '../../state/theme'
import { Icon } from '../../ui/icon'
import { Press } from '../../ui/press'
import { Txt } from '../../ui/text'
import { PIN_ROW, PinRow } from './pin-row'
import { PinSorter } from './pin-sorter'

const BAR = 48

const useStyles = makeStyles((look) => ({
  layer: { ...StyleSheet.absoluteFill, zIndex: 1, paddingHorizontal: 10 },
  back: { ...StyleSheet.absoluteFill, backgroundColor: look.overlay },
  panel: {
    flexShrink: 1,
    width: '100%',
    maxWidth: 560,
    alignSelf: 'center',
    borderRadius: 20,
    overflow: 'hidden',
    backgroundColor: look.surface,
    boxShadow: look.shadow,
  },
  title: { height: BAR, paddingHorizontal: 16, lineHeight: BAR },
  foot: {
    height: BAR,
    flexDirection: 'row',
    borderTopWidth: StyleSheet.hairlineWidth,
    borderColor: look.line,
  },
  action: {
    height: BAR,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 16,
  },
  gap: { flex: 1 },
}))

/** Mọi tin đã ghim, nổi trên khung chat ngay chỗ thanh ghim. Bấm một tin là nhảy tới tin đó. */
export function PinPanel(props: { conversationId: string; top: number; onClose: () => void }) {
  const { conversationId, top, onClose } = props
  const { t } = useLocale()
  const act = useAct()
  const go = useGo()
  const engine = useEngine()
  const { accent } = useLook()
  const styles = useStyles()
  const { bottom } = useSafeAreaInsets()
  const canWrite = useMe().permissions.includes('chat.write')
  const items = useChat((state) => state.board[conversationId])
  const pins = useMemo(() => pinsOf(items), [items])
  const [editing, setEditing] = useState(false)
  const none = pins.length === 0
  useEffect(() => {
    if (none) return onClose()
    Keyboard.dismiss()
    const back = BackHandler.addEventListener('hardwareBackPress', () => {
      onClose()
      return true
    })
    return () => back.remove()
  }, [none, onClose])
  const open = ({ message }: BoardItem) => {
    if (!message) return
    onClose()
    go.message({ ...message, conversationId }, message.seq)
  }
  return (
    <View
      style={[styles.layer, { paddingTop: top, paddingBottom: bottom + 10 }]}
      accessibilityViewIsModal
    >
      <Animated.View
        entering={FadeIn.duration(140)}
        exiting={FadeOut.duration(120)}
        style={StyleSheet.absoluteFill}
      >
        <Pressable style={styles.back} accessibilityLabel={t('common.close')} onPress={onClose} />
      </Animated.View>
      <Animated.View
        entering={FadeInUp.duration(160)}
        exiting={FadeOut.duration(120)}
        style={styles.panel}
      >
        <Txt weight={600} style={styles.title}>
          {t('board.pins')}
        </Txt>
        <View style={{ height: pins.length * PIN_ROW, flexShrink: 1 }}>
          {editing ? (
            <PinSorter
              pins={pins}
              onSort={(ids) => void act(() => engine.board.reorder(conversationId, ids))}
              onRemove={(id) => void act(() => api.removeFromBoard(id))}
            />
          ) : (
            <LegendList
              style={{ flex: 1 }}
              data={pins}
              keyExtractor={({ id }) => id}
              getFixedItemSize={() => PIN_ROW}
              recycleItems
              renderItem={({ item }) => (
                <Press onPress={() => open(item)}>
                  <PinRow item={item} />
                </Press>
              )}
            />
          )}
        </View>
        <View style={styles.foot}>
          {canWrite && (
            <Press onPress={() => setEditing(!editing)} style={styles.action}>
              <Txt size={15} weight={600} tone="accent">
                {t(editing ? 'board.sortDone' : 'board.sort')}
              </Txt>
            </Press>
          )}
          <View style={styles.gap} />
          <Press onPress={onClose} style={styles.action}>
            <Txt size={15} weight={600} tone="accent">
              {t('board.fold')}
            </Txt>
            <Icon name="chevronUp" size={16} color={accent} />
          </Press>
        </View>
      </Animated.View>
    </View>
  )
}
