import { View } from 'react-native'
import { useLocale } from '../state/locale'
import { makeStyles, OnSelected, useLook } from '../state/theme'
import { Icon, type IconName } from './icon'
import { Press } from './press'
import { Txt } from './text'

const useStyles = makeStyles((look) => ({
  tabs: {
    flexDirection: 'row',
    marginHorizontal: 12,
    marginTop: 4,
    borderRadius: 18,
    padding: 3,
    backgroundColor: look.secondary,
  },
  /** Nằm trong viên nang nổi, viên nang đã có nền. */
  flush: { flex: 1, marginHorizontal: 0, marginTop: 0, backgroundColor: 'transparent' },
  /** Đứng cùng hàng với tên trang. */
  small: { marginHorizontal: 0, marginTop: 0 },
  tab: { borderRadius: 15 },
  fit: { flexGrow: 1, flexShrink: 1 },
  inner: { minHeight: 38, borderRadius: 15, paddingHorizontal: 10, justifyContent: 'center' },
  tight: { paddingHorizontal: 6 },
  short: { minHeight: 36, paddingHorizontal: 9 },
  on: { backgroundColor: look.selected },
  word: { textAlign: 'center' },
  pair: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  news: {
    position: 'absolute',
    top: 4,
    right: 5,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: look.accent,
  },
}))

/** Vài mục nằm cạnh nhau, chọn một. */
export function Segments<T extends string>(props: {
  value: T
  items: {
    value: T
    label: string
    icon?: IconName | undefined
    /** Có mục mới ở lựa chọn đang khuất. */
    news?: boolean
  }[]
  flush?: boolean
  small?: boolean
  label?: string
  onChange: (value: T) => void
}) {
  const { t } = useLocale()
  const { accent, muted } = useLook()
  const styles = useStyles()
  return (
    <View
      accessibilityRole="tablist"
      accessibilityLabel={props.label}
      style={[styles.tabs, props.flush && styles.flush, props.small && styles.small]}
    >
      {props.items.map(({ value, label, icon, news }) => {
        const selected = value === props.value
        return (
          <View key={value} style={!props.small && styles.fit}>
            <Press
              accessibilityRole="tab"
              accessibilityState={{ selected }}
              accessibilityLabel={news ? t('work.news', { name: label }) : label}
              onPress={() => props.onChange(value)}
              style={styles.tab}
            >
              <View
                style={[
                  styles.inner,
                  props.flush && styles.tight,
                  props.small && styles.short,
                  selected && styles.on,
                ]}
              >
                <OnSelected when={selected}>
                  <View style={icon && styles.pair}>
                    {icon && <Icon name={icon} size={17} color={selected ? accent : muted} />}
                    <Txt
                      size={props.small ? 13.5 : 14}
                      weight={600}
                      tone={selected ? 'accent' : 'muted'}
                      numberOfLines={1}
                      style={styles.word}
                    >
                      {label}
                    </Txt>
                  </View>
                </OnSelected>
                {news && <View style={styles.news} />}
              </View>
            </Press>
          </View>
        )
      })}
    </View>
  )
}
