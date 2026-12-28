import type { ReactNode } from 'react'
import { ActivityIndicator, View } from 'react-native'
import { makeStyles, useLook } from '../state/theme'
import { Icon, type IconName } from './icon'
import { Press } from './press'
import { Txt } from './text'

const useStyles = makeStyles((look) => ({
  button: {
    minHeight: 48,
    borderRadius: 24,
    paddingHorizontal: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  small: { minHeight: 40, borderRadius: 20, paddingHorizontal: 14 },
  share: { flex: 1, paddingHorizontal: 6, gap: 6 },
  primary: { backgroundColor: look.accent },
  secondary: { backgroundColor: look.secondary },
  quiet: {},
  icon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  disc: { position: 'absolute', inset: 0, borderRadius: 22, backgroundColor: look.accent },
}))

export function Button(props: {
  children: string
  onPress: () => void
  variant?: 'primary' | 'secondary' | 'quiet'
  icon?: IconName
  small?: boolean
  /** Đứng cùng hàng với vài nút khác và chia đều bề ngang. */
  share?: boolean
  loading?: boolean
  disabled?: boolean
}) {
  const { variant = 'primary', icon, loading, disabled, small, share } = props
  const look = useLook()
  const styles = useStyles()
  const color = variant === 'primary' ? look.onAccent : look.accent
  return (
    <Press
      accessibilityState={{ busy: loading, disabled }}
      disabled={loading || disabled}
      onPress={props.onPress}
      style={[styles.button, small && styles.small, share && styles.share, styles[variant]]}
    >
      {loading ? (
        <ActivityIndicator color={color} />
      ) : (
        icon && <Icon name={icon} size={share ? 16 : 18} color={color} />
      )}
      <Txt weight={600} size={share ? 14 : small ? 15 : 16} style={{ color }}>
        {props.children}
      </Txt>
    </Press>
  )
}

export function IconButton(props: {
  icon: IconName
  label: string
  onPress?: () => void
  filled?: boolean
  /** Nút phụ lặp lại ở từng dòng, vẽ nhạt để không lấn chữ. */
  faint?: boolean
  disabled?: boolean
  badge?: ReactNode
}) {
  const { icon, label, onPress, filled, faint, disabled, badge } = props
  const look = useLook()
  const styles = useStyles()
  return (
    <View>
      <Press
        round
        accessibilityLabel={label}
        disabled={disabled}
        onPress={onPress}
        style={styles.icon}
      >
        {/* Nền nằm ở lớp riêng: trên Android, gợn sóng của nút tròn che mất màu nền của chính nó. */}
        {filled && <View style={styles.disc} />}
        <Icon name={icon} color={filled ? look.onAccent : faint ? look.muted : look.ink} />
      </Press>
      {badge}
    </View>
  )
}
