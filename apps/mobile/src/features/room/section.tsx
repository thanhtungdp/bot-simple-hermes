import { type ReactNode, useState } from 'react'
import { StyleSheet, View } from 'react-native'
import { makeStyles, useLook } from '../../state/theme'
import { Icon, type IconName } from '../../ui/icon'
import { Press } from '../../ui/press'
import { Txt } from '../../ui/text'

const useStyles = makeStyles((look) => ({
  section: { borderTopWidth: StyleSheet.hairlineWidth, borderColor: look.line },
  head: {
    minHeight: 54,
    borderRadius: 14,
    paddingHorizontal: 6,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  title: { flex: 1 },
  body: { paddingHorizontal: 6, paddingBottom: 16, gap: 8 },
}))

/** Một phần gấp mở được trong trang thông tin. Nội dung chỉ tải khi mở. */
export function Section(props: {
  title: string
  icon: IconName
  count?: number
  startOpen?: boolean
  children: ReactNode
}) {
  const { muted } = useLook()
  const styles = useStyles()
  const [open, setOpen] = useState(props.startOpen ?? false)
  return (
    <View style={styles.section}>
      <Press
        accessibilityState={{ expanded: open }}
        onPress={() => setOpen(!open)}
        style={styles.head}
      >
        <Icon name={props.icon} size={20} color={muted} />
        <Txt weight={600} style={styles.title}>
          {props.title}
        </Txt>
        {Boolean(props.count) && (
          <Txt size={14} tone="muted">
            {props.count}
          </Txt>
        )}
        <Icon name={open ? 'chevronUp' : 'chevronDown'} size={18} color={muted} />
      </Press>
      {open && <View style={styles.body}>{props.children}</View>}
    </View>
  )
}
