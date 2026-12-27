import { useIsFocused } from 'expo-router'
import { useEffect, useState } from 'react'
import { BackHandler, StyleSheet, View } from 'react-native'
import { SafeAreaInsetsContext, useSafeAreaInsets } from 'react-native-safe-area-context'
import { useLocale } from '../../state/locale'
import { makeStyles, OnSelected, useLook } from '../../state/theme'
import { Icon } from '../../ui/icon'
import { Press } from '../../ui/press'
import { Txt } from '../../ui/text'
import { type Tab, useTabs, useUnreadRooms } from './tabs'
import { showTab, type TabId, useTab } from './use-tab'

const HEIGHT = 62
const LIFT = 8

const useStyles = makeStyles((look) => ({
  page: { flex: 1 },
  hidden: { display: 'none' },
  dock: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    paddingHorizontal: 10,
  },
  fade: { experimental_backgroundImage: look.dockFade },
  bar: {
    height: HEIGHT,
    borderRadius: HEIGHT / 2,
    padding: 4,
    // Đủ năm mục trên màn hình hẹp: các nút tự co lại.
    maxWidth: '100%',
    flexDirection: 'row',
    backgroundColor: look.dock,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: look.line,
    boxShadow: look.shadow,
  },
  tab: { width: 92, flexShrink: 1, borderRadius: HEIGHT / 2 },
  inner: {
    flex: 1,
    borderRadius: HEIGHT / 2,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 1,
  },
  on: { backgroundColor: look.selected },
  badge: {
    position: 'absolute',
    top: -7,
    left: 14,
    minWidth: 22,
    height: 22,
    borderRadius: 11,
    paddingHorizontal: 5,
    // Icon của mục đang mở cùng màu với số, thiếu viền thì hai thứ dính vào nhau.
    borderWidth: 2,
    borderColor: look.surface,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: look.accent,
  },
}))

function TabButton({ id, label, icon }: Pick<Tab, 'id' | 'label' | 'icon'>) {
  const { t } = useLocale()
  const styles = useStyles()
  const selected = useTab((state) => state.tab === id)
  const unread = useUnreadRooms()
  const badge = id === 'chat' ? unread : undefined
  return (
    <Press
      accessibilityRole="tab"
      accessibilityLabel={badge ? `${t(label)}, ${badge}` : t(label)}
      accessibilityState={{ selected }}
      onPress={() => showTab(id)}
      style={styles.tab}
    >
      <View style={[styles.inner, selected && styles.on]}>
        <OnSelected when={selected}>
          <TabFace icon={icon} selected={selected} />
          <Txt
            size={12}
            weight={selected ? 700 : 600}
            tone={selected ? 'accent' : 'muted'}
            numberOfLines={1}
          >
            {t(label)}
          </Txt>
        </OnSelected>
        {badge && (
          <View style={{ position: 'absolute', top: 11, left: '50%' }}>
            <View style={[styles.badge, { left: 4 }]}>
              <Txt size={11} weight={700} tone="onAccent">
                {badge}
              </Txt>
            </View>
          </View>
        )}
      </View>
    </Press>
  )
}

function TabFace({ icon, selected }: { icon: Tab['icon']; selected: boolean }) {
  const { accent, muted } = useLook()
  return <Icon name={icon} size={23} color={selected ? accent : muted} solid={selected} />
}

/** Nút quay lại của Android đưa về Chat trước khi thoát app. */
function useBackToChat(tab: TabId) {
  const focused = useIsFocused()
  useEffect(() => {
    if (!focused || tab === 'chat') return
    const back = BackHandler.addEventListener('hardwareBackPress', () => {
      showTab('chat')
      return true
    })
    return () => back.remove()
  }, [focused, tab])
}

/** Thanh tab nổi trên danh sách. Các mục đã mở vẫn giữ nguyên chỗ đang cuộn. */
export function FloatingTabs() {
  const { t } = useLocale()
  const styles = useStyles()
  const insets = useSafeAreaInsets()
  const tabs = useTabs()
  const tab = useTab((state) => state.tab)
  const [opened, setOpened] = useState<TabId[]>([tab])
  if (!opened.includes(tab)) setOpened([...opened, tab])
  useBackToChat(tab)
  const dock = insets.bottom + LIFT + HEIGHT + LIFT
  return (
    <View style={styles.page}>
      <SafeAreaInsetsContext value={{ ...insets, bottom: dock }}>
        {tabs
          .filter(({ id }) => opened.includes(id))
          .map(({ id, Pane }) => (
            <View key={id} style={id === tab ? styles.page : styles.hidden}>
              <Pane />
            </View>
          ))}
      </SafeAreaInsetsContext>
      <View
        pointerEvents="box-none"
        style={[
          styles.dock,
          // Trang cài đặt có nền riêng nên không mờ được theo màu của danh sách.
          tab !== 'settings' && styles.fade,
          { paddingTop: LIFT, paddingBottom: insets.bottom + LIFT },
        ]}
      >
        <View accessibilityRole="tablist" accessibilityLabel={t('nav.main')} style={styles.bar}>
          {tabs.map(({ id, label, icon }) => (
            <TabButton key={id} id={id} label={label} icon={icon} />
          ))}
        </View>
      </View>
    </View>
  )
}
