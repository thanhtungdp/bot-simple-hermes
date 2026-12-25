import { type ReactNode, useState } from 'react'
import {
  SafeAreaInsetsContext,
  SafeAreaProvider,
  useSafeAreaInsets,
} from 'react-native-safe-area-context'
import { Tabs } from 'react-native-screens'
import { useLocale } from '../../state/locale'
import { usePanes } from '../../state/panes'
import { useLook } from '../../state/theme'
import { FloatingTabs } from './floating-tabs'
import { TABS, useUnreadRooms } from './tabs'
import { showTab, type TabId, useTab } from './use-tab'

/** Biểu tượng có sẵn của iPhone, lúc thường và lúc đang chọn. */
const SYMBOLS = {
  chat: ['bubble.left.and.bubble.right', 'bubble.left.and.bubble.right.fill'],
  files: ['folder', 'folder.fill'],
  settings: ['gearshape', 'gearshape.fill'],
} as const

/** Khai rõ cỡ chữ để nhãn nằm đúng chỗ ngay từ đầu, không đợi tới lúc được chọn. */
const LABEL = { tabBarItemTitleFontSize: 10, tabBarItemTitleFontWeight: '600' } as const
const APPEARANCE = { stacked: { normal: LABEL, selected: LABEL } }

/** Thanh tab chiếm thêm chỗ ở đáy. Mép trên thì theo trang ngoài, vì thanh cuộc gọi có thể đang mở. */
function Inside({ top, children }: { top: number; children: ReactNode }) {
  const insets = useSafeAreaInsets()
  return <SafeAreaInsetsContext value={{ ...insets, top }}>{children}</SafeAreaInsetsContext>
}

/** Thanh tab gốc của iOS, nên có sẵn lớp kính, cử chỉ và cỡ chữ của hệ thống. */
function NativeTabs() {
  const { t } = useLocale()
  const { accent } = useLook()
  const { top } = useSafeAreaInsets()
  const tab = useTab((state) => state.tab)
  const unread = useUnreadRooms()
  const [provenance, setProvenance] = useState(0)
  return (
    <Tabs.Host
      navStateRequest={{ selectedScreenKey: tab, baseProvenance: provenance }}
      onTabSelected={({ nativeEvent }) => {
        setProvenance(nativeEvent.provenance)
        showTab(nativeEvent.selectedScreenKey as TabId)
      }}
      ios={{ tabBarTintColor: accent, tabBarControllerMode: 'tabBar' }}
    >
      {TABS.map(({ id, label, Pane }) => (
        <Tabs.Screen
          key={id}
          screenKey={id}
          title={t(label)}
          badgeValue={id === 'chat' ? unread : undefined}
          ios={{
            standardAppearance: APPEARANCE,
            scrollEdgeAppearance: APPEARANCE,
            icon: { type: 'sfSymbol', name: SYMBOLS[id][0] },
            selectedIcon: { type: 'sfSymbol', name: SYMBOLS[id][1] },
            overrideScrollViewContentInsetAdjustmentBehavior: false,
          }}
        >
          <SafeAreaProvider>
            <Inside top={top}>
              <Pane />
            </Inside>
          </SafeAreaProvider>
        </Tabs.Screen>
      ))}
    </Tabs.Host>
  )
}

/** Hai cột thì thanh gốc không nằm gọn trong cột trái được, nên dùng thanh nổi. */
export function Home() {
  return usePanes().wide ? <FloatingTabs /> : <NativeTabs />
}
