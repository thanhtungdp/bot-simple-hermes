import { View } from 'react-native'
import { makeStyles } from '../state/theme'
import { Press } from './press'
import { Txt } from './text'

const useStyles = makeStyles((look) => ({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 4 },
  cell: {
    width: 48,
    height: 48,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
  },
  on: { borderColor: look.accent, backgroundColor: look.selected },
}))

/** Chọn một biểu tượng. */
export function EmojiGrid(props: {
  label: string
  options: readonly string[]
  value: string
  onChange: (value: string) => void
}) {
  const styles = useStyles()
  return (
    <View style={{ gap: 6 }}>
      <Txt size={14} weight={600}>
        {props.label}
      </Txt>
      <View accessibilityRole="radiogroup" accessibilityLabel={props.label} style={styles.grid}>
        {props.options.map((option) => (
          <Press
            key={option}
            accessibilityRole="radio"
            accessibilityLabel={option}
            accessibilityState={{ checked: option === props.value }}
            onPress={() => props.onChange(option)}
            style={[styles.cell, option === props.value && styles.on]}
          >
            <Txt size={24}>{option}</Txt>
          </Press>
        ))}
      </View>
    </View>
  )
}
