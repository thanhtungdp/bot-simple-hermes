import { SplashScreen, Stack } from 'expo-router'
import { StyleSheet, View } from 'react-native'
import { ListPane } from '../../features/list/list-pane'
import { usePushBridge } from '../../features/notifications/use-push-bridge'
import { ChatProvider } from '../../state/chat'
import { usePanes } from '../../state/panes'
import { makeStyles } from '../../state/theme'
import { Backdrop } from '../../ui/wall'

export const unstable_settings = { initialRouteName: 'index' }

const useStyles = makeStyles((look) => ({
  row: { flex: 1, flexDirection: 'row' },
  list: { borderRightWidth: StyleSheet.hairlineWidth, borderColor: look.line },
  content: { backgroundColor: look.liquid ? undefined : look.surface },
}))

/**
 * Khung chat luôn nằm trong cùng một ngăn xếp, kể cả khi mở hay gập máy. Mở ra thì danh sách hiện
 * thêm ở bên trái, gập lại thì ẩn đi, còn tin đang đọc và chữ đang gõ không bị dựng lại.
 */
function Panes() {
  const { wide, list, gap } = usePanes()
  usePushBridge()
  const styles = useStyles()
  return (
    <View style={styles.row}>
      {wide && (
        <View style={[styles.list, { width: list, marginRight: gap }]}>
          <ListPane />
        </View>
      )}
      <View style={{ flex: 1 }}>
        <Stack
          screenOptions={{
            headerShown: false,
            animation: wide ? 'none' : 'default',
            contentStyle: styles.content,
            freezeOnBlur: true,
          }}
        >
          <Stack.Screen name="index" />
          <Stack.Screen name="c/[id]" />
          <Stack.Screen name="t/[id]/[threadId]" options={{ animation: 'default' }} />
          <Stack.Screen
            name="file/[id]"
            options={{ presentation: 'fullScreenModal', animation: 'fade' }}
          />
        </Stack>
      </View>
    </View>
  )
}

export default function Main() {
  return (
    <ChatProvider onReady={SplashScreen.hide}>
      <Backdrop>
        <Panes />
      </Backdrop>
    </ChatProvider>
  )
}
