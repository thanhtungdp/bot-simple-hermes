import { SplashScreen, Stack, usePathname } from 'expo-router'
import { type ReactNode, useEffect } from 'react'
import { StyleSheet, View } from 'react-native'
import { SafeAreaInsetsContext, useSafeAreaInsets } from 'react-native-safe-area-context'
import { CallBar, CallPanel } from '../../features/call/call-panel'
import { CallProvider, useCall } from '../../features/call/call-provider'
import { HoldMenu } from '../../features/chat/hold-menu'
import { Home } from '../../features/home/home'
import { showTab, useTab } from '../../features/home/use-tab'
import { NewMenu } from '../../features/list/new-menu'
import { usePushBridge } from '../../features/notifications/use-push-bridge'
import { SwipePage, SwipeStack } from '../../features/swipe-back/swipe-back'
import { ChatProvider } from '../../state/chat'
import { usePanes } from '../../state/panes'
import { makeStyles } from '../../state/theme'
import { SheetHost } from '../../ui/sheet-host'
import { Backdrop } from '../../ui/wall'

export const unstable_settings = { initialRouteName: 'index' }

const useStyles = makeStyles((look) => ({
  row: { flex: 1, flexDirection: 'row' },
  full: { flex: 1 },
  away: { display: 'none' },
  list: { borderRightWidth: StyleSheet.hairlineWidth, borderColor: look.line },
  /** Mỗi trang tự tô nền, để lúc vuốt thấy được trang bên dưới. */
  content: {
    backgroundColor:
      process.env.EXPO_OS === 'android' ? 'transparent' : look.liquid ? undefined : look.surface,
  },
}))

/**
 * Mỗi máy một kiểu: Android hiện dần tại chỗ, iPhone trượt ngang. Trên iPhone, kiểu `default` không nhận cú vuốt giữa
 * trang để quay lại (đã thử trên máy ảo). `slide_from_right` đi cùng `animationMatchesGesture` thì nhận.
 */
const OPEN = process.env.EXPO_OS === 'android' ? 'fade' : 'slide_from_right'
/** Hai cột thì các trang này nằm hẳn ở khung phải, không vuốt đi được. */
const ROOMS = ['c/[id]', 'new-thread/[id]']
/** Ngón tay đã đưa trang đi rồi thì không chạy hiệu ứng nữa. */
const open = (still: boolean) => (still ? 'none' : OPEN)

/**
 * Khung chat luôn nằm trong cùng một ngăn xếp, kể cả khi mở hay gập máy. Mở ra thì danh sách hiện
 * thêm ở bên trái, gập lại thì ẩn đi, còn tin đang đọc và chữ đang gõ không bị dựng lại.
 */
function Panes() {
  const { wide, list, gap } = usePanes()
  usePushBridge()
  const styles = useStyles()
  // Sơ đồ cần cả màn hình, nên khung bên phải nhường chỗ cho tới khi có trang nào được mở.
  const chart = useTab(({ tab }) => tab === 'chart') && wide
  const path = usePathname()
  // biome-ignore lint/correctness/useExhaustiveDependencies: chỉ khi vừa mở một trang khác
  useEffect(() => {
    if (chart && path !== '/') showTab('chat')
  }, [path])
  return (
    <View style={styles.row}>
      {wide && (
        <View style={chart ? styles.full : [styles.list, { width: list, marginRight: gap }]}>
          <Home />
        </View>
      )}
      <View style={chart ? styles.away : styles.full}>
        <SwipeStack>
          {({ still, nativeProps }) => (
            <Stack
              unstable_nativeProps={nativeProps}
              screenLayout={({ route, children }) => (
                <SwipePage
                  id={route.key}
                  root={route.name === 'index'}
                  able={route.name !== 'file/[id]' && !(wide && ROOMS.includes(route.name))}
                >
                  {children}
                </SwipePage>
              )}
              screenOptions={{
                headerShown: false,
                animation: wide ? 'none' : open(still),
                fullScreenGestureEnabled: true,
                animationMatchesGesture: true,
                contentStyle: styles.content,
                freezeOnBlur: true,
              }}
            >
              <Stack.Screen name="index" />
              <Stack.Screen name="c/[id]" />
              <Stack.Screen name="new-thread/[id]" />
              <Stack.Screen name="t/[id]/[threadId]" options={{ animation: open(still) }} />
              <Stack.Screen name="add/[id]" options={{ animation: open(still) }} />
              <Stack.Screen
                name="forward/[id]"
                options={({ route }) =>
                  // Mở từ trang xem file, vốn đã che cả màn hình.
                  (route.params as { kind?: string } | undefined)?.kind === 'file'
                    ? { presentation: 'fullScreenModal' }
                    : { animation: open(still) }
                }
              />
              <Stack.Screen name="members/[id]" options={{ animation: open(still) }} />
              <Stack.Screen
                name="file/[id]"
                options={{ presentation: 'fullScreenModal', animation: 'fade' }}
              />
            </Stack>
          )}
        </SwipeStack>
      </View>
    </View>
  )
}

/** Thanh cuộc gọi thu nhỏ đã chừa chỗ cho mép trên của máy, nên các trang bên dưới không chừa nữa. */
function UnderCall({ children }: { children: ReactNode }) {
  const insets = useSafeAreaInsets()
  const small = useCall((call) => call?.small ?? false)
  return (
    <SafeAreaInsetsContext value={small ? { ...insets, top: 0 } : insets}>
      {children}
    </SafeAreaInsetsContext>
  )
}

export default function Main() {
  // Đăng nhập lại thì bắt đầu từ Chat.
  useEffect(() => () => showTab('chat'), [])
  return (
    <ChatProvider onReady={SplashScreen.hide}>
      <CallProvider>
        <Backdrop>
          <CallBar />
          <UnderCall>
            <Panes />
          </UnderCall>
          <NewMenu />
          <HoldMenu />
          <SheetHost />
          <CallPanel />
        </Backdrop>
      </CallProvider>
    </ChatProvider>
  )
}
