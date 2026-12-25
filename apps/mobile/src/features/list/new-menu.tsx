import { router } from 'expo-router'
import { useEffect } from 'react'
import { BackHandler, Keyboard, Pressable, StyleSheet, View } from 'react-native'
import Animated, { Easing, FadeOut, Keyframe } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { create } from 'zustand'
import { useLocale } from '../../state/locale'
import { usePanes } from '../../state/panes'
import { useMe } from '../../state/session'
import { makeStyles, useLook } from '../../state/theme'
import { IconButton } from '../../ui/button'
import { Icon } from '../../ui/icon'
import { Press } from '../../ui/press'
import { Txt } from '../../ui/text'

const WIDTH = 216
/** Bảng nở ra từ góc có dấu cộng. */
const grow = new Keyframe({
  from: { opacity: 0, transform: [{ scale: 0.86 }] },
  to: { opacity: 1, transform: [{ scale: 1 }], easing: Easing.out(Easing.cubic) },
}).duration(150)

const useOpen = create(() => ({ open: false }))
const close = () => useOpen.setState({ open: false })

const useStyles = makeStyles((look) => ({
  menu: {
    position: 'absolute',
    width: WIDTH,
    paddingVertical: 6,
    borderRadius: 20,
    transformOrigin: 'top right',
    backgroundColor: look.surface,
    boxShadow: look.shadow,
  },
  item: {
    minHeight: 54,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingHorizontal: 18,
  },
}))

/** Dấu cộng ở đầu danh sách. Ai không được tạo nhóm thì vào thẳng trang chọn người. */
export function NewButton() {
  const { t } = useLocale()
  const mayGroup = useMe().permissions.includes('channels.create')
  const press = () => {
    if (!mayGroup) return router.push('/new')
    Keyboard.dismiss()
    useOpen.setState({ open: true })
  }
  return <IconButton icon="plus" label={t('chat.new')} onPress={press} />
}

function Menu() {
  const { t } = useLocale()
  const look = useLook()
  const styles = useStyles()
  const { top, right } = useSafeAreaInsets()
  const { wide, list } = usePanes()
  useEffect(() => {
    const back = BackHandler.addEventListener('hardwareBackPress', () => {
      close()
      return true
    })
    return () => back.remove()
  }, [])
  const items = [
    { icon: 'user', label: t('chat.newDirect'), href: '/new' },
    { icon: 'users', label: t('chat.newGroup'), href: '/new?group=1' },
  ] as const
  return (
    <View style={[StyleSheet.absoluteFill, { zIndex: 1 }]} accessibilityViewIsModal>
      <Pressable
        style={StyleSheet.absoluteFill}
        accessibilityLabel={t('common.close')}
        onPress={close}
      />
      <Animated.View
        entering={grow}
        exiting={FadeOut.duration(90)}
        style={[
          styles.menu,
          { top: top + 52 },
          wide ? { left: list - WIDTH - 10 } : { right: right + 10 },
        ]}
      >
        {items.map(({ icon, label, href }) => (
          <Press
            key={href}
            accessibilityRole="menuitem"
            onPress={() => {
              close()
              router.push(href)
            }}
            style={styles.item}
          >
            <Icon name={icon} color={look.accent} />
            <Txt weight={600}>{label}</Txt>
          </Press>
        ))}
      </Animated.View>
    </View>
  )
}

export function NewMenu() {
  const open = useOpen((state) => state.open)
  return open ? <Menu /> : null
}
