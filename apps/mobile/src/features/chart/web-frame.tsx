import { requireNativeView } from 'expo'
import { type ComponentType, memo, type RefAttributes, useImperativeHandle, useRef } from 'react'
import { Platform, StyleSheet, type ViewProps } from 'react-native'

export interface FrameHandle {
  /** Chạy một đoạn mã trong trang. */
  run: (script: string) => void
}
export interface FrameProps {
  uri: string
  onMessage: (data: string) => void
  /** Máy thiếu bộ nhớ nên đã tắt trang, phải dựng lại. */
  onGone: () => void
}

interface NativeHandle {
  injectJavaScript: (script: string) => Promise<void>
}
interface NativeProps extends ViewProps {
  source: { uri: string }
  onMessage: (event: { nativeEvent: { data: string } }) => void
  onRenderProcessGone?: () => void
  onContentProcessDidTerminate?: () => void
  scrollEnabled?: boolean
  bounces?: boolean
  hideKeyboardAccessoryView?: boolean
  automaticallyAdjustContentInsets?: boolean
  contentInsetAdjustmentBehavior?: 'never'
}

/** Khung web có sẵn trong mọi bản cài, vì Expo đóng kèm. Nhờ vậy không cần thêm thư viện native. */
const NativeFrame: ComponentType<NativeProps & RefAttributes<NativeHandle>> =
  requireNativeView('ExpoDomWebViewModule')

const IPHONE = {
  scrollEnabled: false,
  bounces: false,
  hideKeyboardAccessoryView: true,
  automaticallyAdjustContentInsets: false,
  contentInsetAdjustmentBehavior: 'never',
} as const

/** Trang web nằm sẵn trong máy. Khung trong suốt nên thấy nền của app. */
export const WebFrame = memo(function WebFrame({
  ref,
  uri,
  onMessage,
  onGone,
}: FrameProps & RefAttributes<FrameHandle>) {
  const native = useRef<NativeHandle>(null)
  useImperativeHandle(
    ref,
    () => ({ run: (script) => void native.current?.injectJavaScript(script).catch(() => {}) }),
    [],
  )
  return (
    <NativeFrame
      ref={native}
      source={{ uri }}
      style={StyleSheet.absoluteFill}
      onMessage={({ nativeEvent }) => onMessage(nativeEvent.data)}
      {...(Platform.OS === 'ios'
        ? { ...IPHONE, onContentProcessDidTerminate: onGone }
        : { onRenderProcessGone: onGone })}
    />
  )
})
