import { LegendList } from '@legendapp/list/react-native'
import { callablesOf, findCallables, putName, typedName } from '@simple/chat-core'
import type { Conversation, Mentionable } from '@simple/contracts'
import { memo, useMemo, useState } from 'react'
import { View } from 'react-native'
import { useKeyboardState } from 'react-native-keyboard-controller'
import Animated, { FadeInDown } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useChat } from '../../state/chat'
import { useLocale } from '../../state/locale'
import { useMe } from '../../state/session'
import { makeStyles } from '../../state/theme'
import { BotFace, PersonFace } from '../../ui/faces'
import { useFloatHeight } from '../../ui/float'
import { Press } from '../../ui/press'
import { Txt } from '../../ui/text'

const ROW = 48
const PAD = 5
/** Thấy lưng chừng dòng thứ sáu, để biết là còn cuộn được. */
const TALLEST = ROW * 5.5
const NOBODY: never[] = []

const useStyles = makeStyles((look) => ({
  layer: {
    flex: 1,
    justifyContent: 'flex-end',
    width: '100%',
    maxWidth: 780,
    alignSelf: 'center',
    paddingHorizontal: 8,
    pointerEvents: 'box-none',
  },
  menu: {
    overflow: 'hidden',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: look.line,
    backgroundColor: look.surface,
    boxShadow: look.shadow,
  },
  row: {
    height: ROW,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 12,
  },
  role: { flex: 1 },
  name: { flexShrink: 1 },
}))

/** Gợi ý người và bot khi gõ @ trong nhóm. */
export function useMentions(conversation: Conversation, text: string, caret: number) {
  const me = useMe()
  const members = useChat((state) => state.members[conversation.id]) ?? NOBODY
  const callables = useMemo(
    () => callablesOf(conversation, members, me.id),
    [conversation, members, me.id],
  )
  const typed = callables.length > 0 ? typedName(text, caret) : undefined
  const options = useMemo(
    () => (typed === undefined ? NOBODY : findCallables(callables, typed)),
    [callables, typed],
  )
  return {
    options,
    put: ({ name }: Mentionable) => putName(text, caret, typed ?? '', name),
  }
}

const Row = memo(function Row(props: {
  option: Mentionable
  look: Conversation['agents'][number] | undefined
  onPick: (target: Mentionable) => void
}) {
  const { option, look, onPick } = props
  const styles = useStyles()
  return (
    <Press onPress={() => onPick(option)} style={styles.row}>
      {look ? (
        <BotFace color={look.color} shape={look.shape} avatar={look.avatar} size={30} />
      ) : (
        <PersonFace id={option.id} name={option.name} size={30} />
      )}
      <Txt weight={600} numberOfLines={1} style={styles.name}>
        {option.name}
      </Txt>
      {look && (
        <Txt size={14} tone="muted" numberOfLines={1} style={styles.role}>
          {look.role}
        </Txt>
      )}
    </Press>
  )
})

/**
 * Bảng tên nổi trên tin nhắn, ngay trên ô nhập. Nằm ngoài phần được đo của ô nhập nên mở ra hay thu
 * lại đều không đẩy tin nào. Chỉ vẽ những dòng đang thấy, nhóm trăm người vẫn cuộn nhẹ.
 */
export function MentionMenu(props: {
  conversation: Conversation
  options: Mentionable[]
  onPick: (target: Mentionable) => void
}) {
  const { t } = useLocale()
  const styles = useStyles()
  const { conversation, options, onPick } = props
  const { bottom } = useSafeAreaInsets()
  const top = useFloatHeight()
  const keyboard = useKeyboardState((state) => (state.isVisible ? state.height : 0))
  const [room, setRoom] = useState(0)
  // Cả lớp này trượt lên theo bàn phím, nên phần trên bị đầu trang che đúng bằng chừng đó.
  const free = room - top - Math.max(0, keyboard - bottom)
  const height = Math.min(options.length * ROW + PAD * 2, TALLEST, Math.max(free, ROW * 1.5))
  return (
    <View style={styles.layer} onLayout={({ nativeEvent }) => setRoom(nativeEvent.layout.height)}>
      {options.length > 0 && room > 0 && (
        <Animated.View
          entering={FadeInDown.duration(140)}
          accessibilityLabel={t('mention.label')}
          style={[styles.menu, { height }]}
        >
          <LegendList
            style={{ flex: 1 }}
            data={options}
            extraData={conversation}
            keyExtractor={({ id }) => id}
            getFixedItemSize={() => ROW}
            recycleItems
            keyboardShouldPersistTaps="always"
            contentContainerStyle={{ paddingVertical: PAD }}
            renderItem={({ item }) => (
              <Row
                option={item}
                look={conversation.agents.find(({ id }) => id === item.id)}
                onPick={onPick}
              />
            )}
          />
        </Animated.View>
      )}
    </View>
  )
}
