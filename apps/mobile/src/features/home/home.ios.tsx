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
import { useTabs, useUnreadRooms } from './tabs'
import { showTab, type TabId, useTab } from './use-tab'

/** Biểu tượng có sẵn của iPhone, lúc thường và lúc đang chọn. */
/** Ảnh vẽ từ bộ icon chung: `pnpm --filter @simple/brand solar`. */
const ICONS = {
  chat: [require('../../../assets/tabs/chat.png'), require('../../../assets/tabs/chat-on.png')],
  data: [require('../../../assets/tabs/table.png'), require('../../../assets/tabs/table-on.png')],
  files: [
    require('../../../assets/tabs/folder.png'),
    require('../../../assets/tabs/folder-on.png'),
  ],
  chart: [
    require('../../../assets/tabs/orgChart.png'),
    require('../../../assets/tabs/orgChart-on.png'),
  ],
  settings: [
    require('../../../assets/tabs/settings.png'),
    require('../../../assets/tabs/settings-on.png'),
  ],
} satisfies Record<TabId, [number, number]>

const tabIcon = (imageSource: number) =>
  ({ type: 'imageSource', imageSource, renderingMode: 'template' }) as const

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
  const tabs = useTabs()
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
      {tabs.map(({ id, label, Pane }) => (
        <Tabs.Screen
          key={id}
          screenKey={id}
          title={t(label)}
          badgeValue={id === 'chat' ? unread : undefined}
          ios={{
            icon: tabIcon(ICONS[id][0]),
            selectedIcon: tabIcon(ICONS[id][1]),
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
