import type { ReactNode } from 'react'
import { View } from 'react-native'
import { makeStyles } from '../../state/theme'
import { Press } from '../../ui/press'
import { Txt } from '../../ui/text'
import { ROW_HEIGHT } from './conversation-row'

const useStyles = makeStyles(() => ({
  row: {
    minHeight: ROW_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
  },
  body: { flex: 1, minWidth: 0 },
}))

/** Một bot, một người, hoặc một tin tìm được. */
export function SimpleRow(props: {
  face: ReactNode
  title: string
  detail: ReactNode
  onPress: () => void
}) {
  const styles = useStyles()
  return (
    <Press onPress={props.onPress} style={styles.row}>
      {props.face}
      <View style={styles.body}>
        <Txt weight={600} numberOfLines={1}>
          {props.title}
        </Txt>
        <Txt size={14} tone="muted" numberOfLines={1}>
          {props.detail}
        </Txt>
      </View>
    </Press>
  )
}
