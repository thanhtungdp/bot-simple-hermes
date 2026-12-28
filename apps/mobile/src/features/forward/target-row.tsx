import type { ForwardTarget } from '@simple/chat-core'
import { memo } from 'react'
import { View } from 'react-native'
import { useLocale } from '../../state/locale'
import { makeStyles, useLook } from '../../state/theme'
import { BotFace, ConversationFace, PersonFace } from '../../ui/faces'
import { Icon } from '../../ui/icon'
import { Press } from '../../ui/press'
import { Txt } from '../../ui/text'

export const TARGET_ROW = 64
const FACE = 44

const useStyles = makeStyles((look) => ({
  row: {
    height: TARGET_ROW,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
  },
  words: { flex: 1 },
  box: {
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 2,
    borderColor: look.fieldLine,
    alignItems: 'center',
    justifyContent: 'center',
  },
  on: { backgroundColor: look.accent, borderColor: look.accent },
}))

function Face({ item }: { item: ForwardTarget }) {
  if (item.kind === 'room') return <ConversationFace conversation={item.who} size={FACE} />
  if (item.kind === 'person') return <PersonFace id={item.id} name={item.name} size={FACE} />
  const { color, shape, avatar } = item.who
  return <BotFace color={color} shape={shape} avatar={avatar} size={FACE} />
}

function useDetail(item: ForwardTarget) {
  const { t } = useLocale()
  if (item.kind === 'agent') return item.who.role
  if (item.kind === 'person') return item.who.title
  const { kind, memberCount, agents, agent } = item.who
  return kind === 'channel'
    ? t('channel.size', { people: memberCount, bots: agents.length })
    : (agent?.role ?? t('person.direct'))
}

/** Một nơi nhận, bấm vào để chọn hoặc bỏ. */
export const TargetRow = memo(function TargetRow(props: {
  item: ForwardTarget
  on: boolean
  disabled: boolean
  onToggle: (item: ForwardTarget) => void
}) {
  const { item, on } = props
  const look = useLook()
  const styles = useStyles()
  const detail = useDetail(item)
  return (
    <Press
      disabled={props.disabled}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: on }}
      onPress={() => props.onToggle(item)}
      style={styles.row}
    >
      <Face item={item} />
      <View style={styles.words}>
        <Txt weight={600} numberOfLines={1}>
          {item.name}
        </Txt>
        {Boolean(detail) && (
          <Txt size={14} tone="muted" numberOfLines={1}>
            {detail}
          </Txt>
        )}
      </View>
      <View style={[styles.box, on && styles.on]}>
        {on && <Icon name="check" size={15} color={look.onAccent} />}
      </View>
    </Press>
  )
})
