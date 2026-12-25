import { Switch, View } from 'react-native'
import { makeStyles, useLook } from '../state/theme'
import { Icon, type IconName } from './icon'
import { Txt } from './text'

const useStyles = makeStyles(() => ({
  row: { minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 6 },
  words: { flex: 1 },
}))

export function Toggle(props: {
  icon?: IconName
  label: string
  hint?: string
  value: boolean
  disabled?: boolean
  onChange: (value: boolean) => void
}) {
  const look = useLook()
  const styles = useStyles()
  const { icon, label, hint, value, onChange, disabled } = props
  return (
    <View style={styles.row}>
      {icon && <Icon name={icon} color={look.muted} />}
      <View style={styles.words}>
        <Txt>{label}</Txt>
        {hint && (
          <Txt size={13} tone="muted">
            {hint}
          </Txt>
        )}
      </View>
      <Switch
        accessibilityLabel={label}
        value={value}
        disabled={disabled}
        onValueChange={onChange}
        trackColor={{ true: look.accent, false: look.dark ? look.fieldLine : look.line }}
        thumbColor={look.surface}
      />
    </View>
  )
}
