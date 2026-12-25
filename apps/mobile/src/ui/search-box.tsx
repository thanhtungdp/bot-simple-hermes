import { TextInput, View } from 'react-native'
import { useLocale } from '../state/locale'
import { makeStyles, useLook } from '../state/theme'
import { Icon } from './icon'
import { Press } from './press'
import { font, MAX_SCALE } from './text'

const useStyles = makeStyles((look) => ({
  box: {
    height: 44,
    borderRadius: 22,
    marginHorizontal: 12,
    marginTop: 6,
    marginBottom: 8,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: look.secondary,
  },
  input: { flex: 1, minWidth: 0, paddingVertical: 0, color: look.ink },
}))

export function SearchBox(props: {
  label: string
  value: string
  onChange: (value: string) => void
}) {
  const { label, value, onChange } = props
  const { t } = useLocale()
  const look = useLook()
  const styles = useStyles()
  return (
    <View style={styles.box}>
      <Icon name="search" size={18} color={look.muted} />
      <TextInput
        value={value}
        onChangeText={onChange}
        placeholder={label}
        accessibilityLabel={label}
        placeholderTextColor={look.muted}
        maxFontSizeMultiplier={MAX_SCALE}
        returnKeyType="search"
        autoCorrect={false}
        style={[font(look, 16, 400, 1.3), styles.input]}
      />
      {value !== '' && (
        <Press
          round
          hitSlop={12}
          accessibilityLabel={t('common.close')}
          onPress={() => onChange('')}
        >
          <Icon name="close" size={18} color={look.muted} />
        </Press>
      )}
    </View>
  )
}
