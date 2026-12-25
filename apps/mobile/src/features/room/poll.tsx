import { api } from '@simple/chat-core'
import type { BoardItem } from '@simple/contracts'
import { View } from 'react-native'
import { useAct } from '../../lib/act'
import { useTask } from '../../lib/use-task'
import { useMe } from '../../state/session'
import { makeStyles } from '../../state/theme'
import { Press } from '../../ui/press'
import { Txt } from '../../ui/text'

const useStyles = makeStyles((look) => ({
  list: { gap: 6 },
  option: {
    minHeight: 46,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: look.line,
    paddingHorizontal: 12,
    paddingVertical: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: look.surface,
  },
  mine: { borderColor: look.accent },
  part: { position: 'absolute', left: 0, top: 0, bottom: 0, backgroundColor: look.secondary },
  words: { flex: 1 },
}))

/** Bấm để bỏ phiếu, bấm lại để rút phiếu. */
export function Poll({ item }: { item: BoardItem }) {
  const me = useMe()
  const act = useAct()
  const styles = useStyles()
  const { busy, run } = useTask()
  const total = item.options.reduce((sum, { voters }) => sum + voters.length, 0)
  return (
    <View style={styles.list}>
      {item.options.map(({ text, voters }, index) => {
        const mine = voters.some(({ id }) => id === me.id)
        const share = total ? (voters.length / total) * 100 : 0
        return (
          <Press
            // biome-ignore lint/suspicious/noArrayIndexKey: máy chủ gọi lựa chọn theo số thứ tự
            key={index}
            accessibilityState={{ selected: mine }}
            disabled={busy}
            onPress={() => run(() => act(() => api.vote(item.id, mine ? null : index)))}
            style={[styles.option, mine && styles.mine]}
          >
            <View style={[styles.part, { width: `${share}%` }]} />
            <Txt weight={mine ? 600 : 400} style={styles.words}>
              {text}
            </Txt>
            <Txt weight={600}>{voters.length}</Txt>
          </Press>
        )
      })}
    </View>
  )
}
