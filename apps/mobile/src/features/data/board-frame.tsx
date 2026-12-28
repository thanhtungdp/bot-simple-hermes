import { type BoardState, type FromBoard, PAGE_HEAR } from '@simple/chat-core'
import * as Haptics from 'expo-haptics'
import { Stack } from 'expo-router'
import { useEffect, useRef, useState } from 'react'
import { ActivityIndicator, StyleSheet, View } from 'react-native'
import { usePageFile } from '../../lib/use-page-file'
import { useDark } from '../../state/appearance'
import { useLocale } from '../../state/locale'
import { useMe } from '../../state/session'
import { makeStyles, useLook } from '../../state/theme'
import { type FrameHandle, WebFrame } from '../../ui/web-frame'
import { SideScroll } from '../swipe-back/swipe-back'

const useStyles = makeStyles((look) => ({
  fill: { flex: 1, overflow: 'hidden', backgroundColor: look.surface },
  wait: { ...StyleSheet.absoluteFill, justifyContent: 'center', pointerEvents: 'none' },
}))

type Parts = Partial<Pick<BoardState, 'map' | 'pick' | 'gantt' | 'slice' | 'bottom'>>

/**
 * Bản đồ hoặc Gantt, vẽ bằng một trang web nằm sẵn trong app. Trang không giữ gì riêng: điện thoại tắt nó
 * đi vì thiếu bộ nhớ thì dựng lại từ đúng các phần này.
 */
export function BoardFrame(props: {
  page: 'map' | 'gantt'
  parts: Parts
  onMessage: (message: FromBoard) => void
}) {
  const styles = useStyles()
  const { accent } = useLook()
  const { page, parts } = props
  const uri = usePageFile(page)
  const frame = useRef<FrameHandle>(null)
  const [ready, setReady] = useState(0)
  const [life, setLife] = useState(0)
  const { locale } = useLocale()
  const { theme, reading } = useMe()
  const dark = useDark()
  /** Những gì trang đang có, để mỗi lần chỉ gửi phần vừa đổi. */
  const sent = useRef<Partial<BoardState>>({})
  const listen = useRef(props.onMessage)
  useEffect(() => {
    listen.current = props.onMessage
  })
  const [onMessage] = useState(() => (data: string) => {
    const message = JSON.parse(data) as FromBoard
    if (message.type === 'ready') {
      sent.current = {}
      return setReady((now) => now + 1)
    }
    if (message.type === 'lift') {
      return void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium)
    }
    listen.current(message)
  })
  const [onGone] = useState(() => () => {
    setReady(0)
    setLife((now) => now + 1)
  })

  const look = `${theme}${dark}${JSON.stringify(reading)}`
  const looked = useRef('')
  useEffect(() => {
    if (ready === 0) return
    const { current } = sent
    const fresh = current.locale === undefined
    const state: Partial<BoardState> = {}
    if (fresh || current.locale !== locale) state.locale = locale
    if (fresh || looked.current !== look)
      Object.assign(state, { theme: { id: theme, dark }, reading })
    looked.current = look
    for (const key of ['map', 'pick', 'gantt', 'slice', 'bottom'] as const) {
      if (parts[key] !== undefined && parts[key] !== current[key]) {
        Object.assign(state, { [key]: parts[key] })
      }
    }
    if (Object.keys(state).length === 0) return
    sent.current = { ...current, ...state }
    frame.current?.run(`window.${PAGE_HEAR}?.(${JSON.stringify({ type: 'state', state })});true;`)
  })
  return (
    <View style={styles.fill}>
      {/* Kéo ngang trên trang này là dời bản đồ, nên chỉ vuốt từ mép mới quay lại. */}
      <Stack.Screen options={{ fullScreenGestureEnabled: false }} />
      <SideScroll style={styles.fill}>
        {uri && <WebFrame key={life} ref={frame} uri={uri} onMessage={onMessage} onGone={onGone} />}
      </SideScroll>
      {ready === 0 && (
        <View style={styles.wait}>
          <ActivityIndicator color={accent} />
        </View>
      )}
    </View>
  )
}
