import type { BotMood } from '@simple/brand'
import type { AgentLook } from '@simple/contracts'
import type { ReactNode } from 'react'
import { View } from 'react-native'
import { makeStyles, useLook } from '../../state/theme'
import { BotFace, PersonFace } from '../../ui/faces'
import { Txt } from '../../ui/text'

const FACE = 24
const SHARP = 6

const useStyles = makeStyles((look) => ({
  row: { alignItems: 'flex-start', paddingRight: 10 },
  mineRow: { alignItems: 'flex-end', paddingLeft: 32 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 7, paddingBottom: 4 },
  name: { flexShrink: 1 },
  bubble: {
    maxWidth: '100%',
    borderRadius: look.bubbleRadius,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderWidth: look.bubbleEdge === 'transparent' ? 0 : 1,
    borderColor: look.bubbleEdge,
  },
  theirs: { backgroundColor: look.bubbleThem, borderTopLeftRadius: SHARP },
  mine: { borderTopRightRadius: SHARP },
  /** Chế độ làm việc: câu trả lời chiếm hết bề ngang, sát chữ của trang. */
  paper: { paddingHorizontal: 6 },
  faded: { opacity: 0.7 },
}))

export interface BubbleProps {
  footer?: ReactNode
  children: ReactNode
}

interface Sender {
  agent: AgentLook | null
  name: string
  senderId?: string | null
  mood?: BotMood
}

export function SenderFace({ agent, name, senderId, mood }: Sender) {
  if (!agent) return <PersonFace id={senderId ?? null} name={name} size={FACE} />
  const { color, shape, avatar } = agent
  return <BotFace color={color} shape={shape} avatar={avatar} mood={mood} size={FACE} />
}

/** Ảnh và tên nằm trong bong bóng, nên chữ được dùng gần hết bề ngang. */
export function TheirRow(
  props: BubbleProps &
    Sender & {
      /** Hiện ảnh và tên người gửi. Chỉ tin đầu mỗi lượt trong nhóm mới cần. */
      head?: boolean
      /** Trải hết bề ngang, dành cho câu trả lời có bảng hay đoạn mã. */
      full?: boolean
    },
) {
  const styles = useStyles()
  const { paper } = useLook()
  return (
    <View style={paper ? styles.paper : styles.row}>
      <View style={!paper && [styles.bubble, styles.theirs, props.full && { width: '100%' }]}>
        {props.head && (
          <View style={styles.head}>
            <SenderFace {...props} />
            <Txt size={14} weight={600} tone="accent" numberOfLines={1} style={styles.name}>
              {props.name}
            </Txt>
          </View>
        )}
        {props.children}
      </View>
      {props.footer}
    </View>
  )
}

export function MyRow({ footer, faded, children }: BubbleProps & { faded?: boolean }) {
  const { bubbleMe } = useLook()
  const styles = useStyles()
  const paint = bubbleMe.startsWith('linear')
    ? { backgroundImage: bubbleMe }
    : { backgroundColor: bubbleMe }
  return (
    <View style={styles.mineRow}>
      <View style={[styles.bubble, styles.mine, paint, faded && styles.faded]}>{children}</View>
      {footer}
    </View>
  )
}
