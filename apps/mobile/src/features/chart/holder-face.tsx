import type { Holder } from '@simple/chat-core'
import { View } from 'react-native'
import { makeStyles, useLook } from '../../state/theme'
import { BotFace, PersonFace } from '../../ui/faces'
import { Icon } from '../../ui/icon'
import { Txt } from '../../ui/text'

const useStyles = makeStyles((look) => ({
  blank: { alignItems: 'center', justifyContent: 'center' },
  dashed: { borderWidth: 1.5, borderStyle: 'dashed', borderColor: look.fieldLine },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 10, maxWidth: '100%' },
  name: { flexShrink: 1 },
}))

/** Mặt của người hoặc bot đang ngồi ghế, ghế trống thì là vòng nét đứt. */
export function HolderFace({ holder, size = 40 }: { holder: Holder | undefined; size?: number }) {
  const styles = useStyles()
  const { muted } = useLook()
  if (holder?.kind === 'person') return <PersonFace id={holder.id} name={holder.name} size={size} />
  if (holder?.look) return <BotFace {...holder.look} avatar={holder.avatar ?? null} size={size} />
  const box = { width: size, height: size, borderRadius: size / 2 }
  return (
    <View style={[styles.blank, box, !holder && styles.dashed]}>
      <Icon name={holder ? 'bolt' : 'user'} size={size * 0.5} color={muted} />
    </View>
  )
}

export function HolderChip({ holder }: { holder: Holder }) {
  const styles = useStyles()
  return (
    <View style={styles.chip}>
      <HolderFace holder={holder} size={30} />
      <Txt numberOfLines={1} style={styles.name}>
        {holder.name}
      </Txt>
    </View>
  )
}
