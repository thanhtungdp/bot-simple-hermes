import {
  BOT_CORNERS,
  BOT_INK,
  BOT_SCREEN_LIGHT,
  BOT_SHAPES,
  BOT_VIEWBOX,
  type BotMood,
  type BotShapeName,
  BUSY_MOODS,
  CHANNEL_INK,
  channelBackground,
  initialsOf,
  PERSON_INK,
  personColor,
} from '@simple/brand'
import { moodOf } from '@simple/chat-core'
import type { Conversation, Run } from '@simple/contracts'
import { Image } from 'expo-image'
import { memo } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import Svg, { Circle, Path, Rect } from 'react-native-svg'
import { authHeaders, serverOrigin } from '../lib/server'
import { useChat } from '../state/chat'
import { useLook } from '../state/theme'
import { Icon } from './icon'
import { font } from './text'

const line = { fill: 'none', stroke: BOT_INK, strokeWidth: 4, strokeLinecap: 'round' } as const
const styles = StyleSheet.create({
  center: { alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  badge: { position: 'absolute', right: -4, bottom: -4 },
})

/** Ảnh tròn hoặc bo góc của người, bot và nhóm. Máy giữ lại nên lần sau hiện ngay. */
function Photo({ id, size, corner }: { id: string; size: number; corner: number }) {
  return (
    <Image
      source={{ uri: `${serverOrigin()}/v1/avatars/${id}`, headers: authHeaders() }}
      style={{ width: size, height: size, borderRadius: size * corner }}
      recyclingKey={id}
      cachePolicy="memory-disk"
    />
  )
}

interface BotLook {
  color: string
  shape: BotShapeName
  mood?: BotMood
  size?: number
}

/** Có ảnh thì hiện ảnh, và thêm mặt bot nhỏ ở góc khi bot đang làm việc. */
export const BotFace = memo(function BotFace({
  avatar,
  ...look
}: BotLook & { avatar?: string | null }) {
  const { shape, mood = 'idle', size = 44 } = look
  if (!avatar) return <DrawnFace {...look} />
  return (
    <View style={{ width: size, height: size }}>
      <Photo id={avatar} size={size} corner={BOT_CORNERS[shape]} />
      {BUSY_MOODS.includes(mood) && (
        <View style={styles.badge}>
          <DrawnFace {...look} size={Math.max(18, size * 0.46)} />
        </View>
      )}
    </View>
  )
})

/** Vẽ một lần rồi giữ nguyên, nên danh sách dài có nhiều bot vẫn cuộn nhẹ. */
const DrawnFace = memo(function DrawnFace(props: BotLook) {
  const { color, shape, mood = 'idle', size = 44 } = props
  return (
    <Svg width={size} height={size} viewBox={BOT_VIEWBOX}>
      <Path d={BOT_SHAPES[shape]} fill={color} />
      {mood === 'done' && <Path d="M18 31q5.5-9 11 0M35 31q5.5-9 11 0" {...line} />}
      {mood === 'sleep' && <Path d="M18 29h10M36 29h10" {...line} />}
      {mood !== 'done' && mood !== 'sleep' && (
        <>
          <Rect x="20" y="21" width="7" height="13" rx="3.5" fill={BOT_INK} />
          <Rect x="37" y="21" width="7" height="13" rx="3.5" fill={BOT_INK} />
        </>
      )}
      {mood === 'typing' &&
        [24, 32, 40].map((x) => <Circle key={x} cx={x} cy="43" r="2.6" fill={BOT_INK} />)}
      {mood === 'working' && (
        <>
          <Rect x="15" y="42" width="34" height="19" rx="4" fill={BOT_INK} />
          <Circle cx="32" cy="51.5" r="2.5" fill={BOT_SCREEN_LIGHT} />
        </>
      )}
      {mood === 'ask' && (
        <>
          <Circle cx="53" cy="11" r="10" fill={BOT_INK} />
          <Path d="M53 5.5v6.5M53 16v.2" {...line} strokeWidth={3} stroke={BOT_SCREEN_LIGHT} />
        </>
      )}
    </Svg>
  )
})

export function PersonFace({
  id,
  name,
  size = 44,
}: {
  id: string | null
  name: string
  size?: number
}) {
  const avatar = useChat((state) => (id ? state.people[id]?.avatar : null))
  const theme = useLook()
  const box = { width: size, height: size, borderRadius: size / 2 }
  if (avatar) return <Photo id={avatar} size={size} corner={0.5} />
  return (
    <View style={[styles.center, box, { backgroundColor: personColor(name) }]}>
      <Text allowFontScaling={false} style={[font(theme, size * 0.36, 600), { color: PERSON_INK }]}>
        {initialsOf(name)}
      </Text>
    </View>
  )
}

export function ChannelFace({
  name,
  look,
  avatar,
  size = 44,
}: {
  name: string
  look: Conversation['look']
  avatar?: string | null
  size?: number
}) {
  const theme = useLook()
  if (avatar) return <Photo id={avatar} size={size} corner={0.32} />
  const icon = look?.icon ?? 'users'
  const color = look ? CHANNEL_INK : theme.accent
  const background = look ? channelBackground(look.color) : theme.secondary
  const box = { width: size, height: size, borderRadius: size * 0.32 }
  const paint = background.startsWith('linear')
    ? { backgroundImage: background }
    : { backgroundColor: background }
  return (
    <View style={[styles.center, box, paint]}>
      {icon === 'users' ? (
        <Icon name="users" size={size * 0.5} color={color} />
      ) : (
        <Text
          allowFontScaling={false}
          style={[font(theme, size * (icon === 'letters' ? 0.38 : 0.5), 700, 1.2), { color }]}
        >
          {icon === 'letters' ? initialsOf(name) : icon}
        </Text>
      )}
    </View>
  )
}

export function ConversationFace({
  conversation,
  run,
  size = 48,
}: {
  conversation: Conversation
  run?: Run | undefined
  size?: number
}) {
  const { agent, peer, title, look, avatar } = conversation
  if (agent) {
    return (
      <BotFace
        color={agent.color}
        shape={agent.shape}
        avatar={agent.avatar}
        mood={moodOf(run)}
        size={size}
      />
    )
  }
  if (peer) return <PersonFace id={peer.id} name={peer.name} size={size} />
  return <ChannelFace name={title} look={look} avatar={avatar} size={size} />
}
