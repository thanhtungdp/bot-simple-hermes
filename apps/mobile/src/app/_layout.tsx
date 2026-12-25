import { setStyle } from 'expo-navigation-bar'
import { Stack } from 'expo-router'
import * as SplashScreen from 'expo-splash-screen'
import { StatusBar } from 'expo-status-bar'
import { useEffect } from 'react'
import { StyleSheet } from 'react-native'
import { GestureHandlerRootView } from 'react-native-gesture-handler'
import { KeyboardProvider } from 'react-native-keyboard-controller'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import { useSystemAppearance } from '../state/appearance'
import { LocaleProvider } from '../state/locale'
import { SessionProvider, useSession } from '../state/session'
import { ThemeProvider, useLook } from '../state/theme'
import { Toaster } from '../ui/toast'

void SplashScreen.preventAutoHideAsync()
SplashScreen.setOptions({ duration: 120, fade: true })

const styles = StyleSheet.create({ root: { flex: 1 } })

function Screens() {
  const signedIn = useSession().me !== null
  // Đã đăng nhập thì danh sách chat tự tắt màn hình chờ, đúng lúc có dữ liệu để hiện.
  useEffect(() => {
    if (!signedIn) SplashScreen.hide()
  }, [signedIn])
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Protected guard={signedIn}>
        <Stack.Screen name="(main)" />
      </Stack.Protected>
      <Stack.Protected guard={!signedIn}>
        <Stack.Screen name="login" options={{ animation: 'fade' }} />
      </Stack.Protected>
    </Stack>
  )
}

/** Chữ trên thanh trạng thái và thanh điều hướng của máy đổi theo nền. */
function Bars() {
  const { dark } = useLook()
  useSystemAppearance()
  useEffect(() => {
    if (process.env.EXPO_OS === 'android') setStyle(dark ? 'light' : 'dark')
  }, [dark])
  return <StatusBar style={dark ? 'light' : 'dark'} />
}

export default function Root() {
  return (
    <GestureHandlerRootView style={styles.root}>
      <SafeAreaProvider>
        <KeyboardProvider>
          <LocaleProvider>
            <SessionProvider>
              <ThemeProvider>
                <Bars />
                <Screens />
                <Toaster />
              </ThemeProvider>
            </SessionProvider>
          </LocaleProvider>
        </KeyboardProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  )
}
