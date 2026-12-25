import type { BotMood } from '@simple/brand'
import type { AgentLook } from '@simple/contracts'
import type { ComponentRef, ReactNode, Ref } from 'react'
import { View } from 'react-native'
import { makeStyles, useLook } from '../../state/theme'
import { BotFace, PersonFace } from '../../ui/faces'
import { Txt } from '../../ui/text'

const FACE = 32
const SHARP = 6

const useStyles = makeStyles((look) => ({
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: 6, paddingRight: 10 },
  mineRow: { alignItems: 'flex-end', paddingLeft: 32 },
  face: { width: FACE },
  side: { flexShrink: 1, alignItems: 'flex-start' },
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
  faded: { opacity: 0.7 },
}))

export interface BubbleProps {
  footer?: ReactNode
  /** Để biết bong bóng nằm đâu khi giữ vào nó. */
  frame?: Ref<ComponentRef<typeof View>> | undefined
  children: ReactNode
}

export function TheirRow(
  props: BubbleProps & {
    agent: AgentLook | null
    name: string
    senderId?: string | null
    mood?: BotMood
    showFace: boolean
    showName?: boolean
    /** Trải hết bề ngang, dành cho câu trả lời có bảng hay đoạn mã. */
    full?: boolean
  },
) {
  const { agent, name, mood } = props
  const styles = useStyles()
  return (
    <View style={styles.row}>
      <View style={styles.face}>
        {props.showFace &&
          (agent ? (
            <BotFace color={agent.color} shape={agent.shape} mood={mood} size={FACE} />
          ) : (
            <PersonFace id={props.senderId ?? null} name={name} size={FACE} />
          ))}
      </View>
      <View style={[styles.side, props.full && { flex: 1 }]}>
        <View
          ref={props.frame}
          style={[styles.bubble, styles.theirs, props.full && { width: '100%' }]}
        >
          {props.showName && props.showFace && (
            <Txt size={13} weight={600} tone="accent" numberOfLines={1}>
              {name}
            </Txt>
          )}
          {props.children}
        </View>
        {props.footer}
      </View>
    </View>
  )
}

export function MyRow({ footer, frame, faded, children }: BubbleProps & { faded?: boolean }) {
  const { bubbleMe } = useLook()
  const styles = useStyles()
  const paint = bubbleMe.startsWith('linear')
    ? { backgroundImage: bubbleMe }
    : { backgroundColor: bubbleMe }
  return (
    <View style={styles.mineRow}>
      <View ref={frame} style={[styles.bubble, styles.mine, paint, faded && styles.faded]}>
        {children}
      </View>
      {footer}
    </View>
  )
}
