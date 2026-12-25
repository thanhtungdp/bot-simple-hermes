import { makeStyles, useLook } from '../state/theme'
import { Icon, type IconName } from './icon'
import { Press } from './press'
import { Txt } from './text'

export { Sheet } from './sheet-host'

const useStyles = makeStyles(() => ({
  row: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingHorizontal: 22,
  },
}))

export interface Action {
  icon: IconName
  label: string
  onPress: () => void
  danger?: boolean
}

/** Một việc trong tấm trượt. */
export function ActionRow({ icon, label, onPress, danger }: Action) {
  const look = useLook()
  const styles = useStyles()
  return (
    <Press onPress={onPress} style={styles.row}>
      <Icon name={icon} color={danger ? look.danger : look.muted} />
      <Txt tone={danger ? 'danger' : 'ink'}>{label}</Txt>
    </Press>
  )
}
