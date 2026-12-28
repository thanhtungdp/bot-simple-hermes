import { type FromPage, PAGE_HEAR, type PageState, type ToPage } from '@simple/chat-core'
import type { Chart } from '@simple/contracts'
import * as Haptics from 'expo-haptics'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useStore } from 'zustand'
import { usePageFile } from '../../lib/use-page-file'
import { useDark } from '../../state/appearance'
import { useLocale } from '../../state/locale'
import { useMe } from '../../state/session'
import { toast } from '../../ui/toast'
import { type FrameHandle, WebFrame } from '../../ui/web-frame'
import type { ChartSpace } from './chart-space'
import { faceOf } from './faces'
import { useEditing, useHolders, useShownChart, useSpace } from './use-chart'

/** Nghe trang: mọi thứ trang muốn mở đều là tấm trượt của app. */
function hearPage(space: ChartSpace, message: FromPage, seen: { rev: number; shown?: Chart }) {
  const { model, ui } = space
  switch (message.type) {
    case 'change': {
      // Trang sửa trên bản cũ, vì app vừa nhận hay vừa đổi bản khác. Bản mới đang trên đường tới trang.
      if (message.rev !== seen.rev) return
      seen.shown = message.draft
      model.change(message.draft, message.group)
      return
    }
    case 'open': {
      const { seatId } = message
      if (seatId) ui.setState({ sheet: { kind: 'seat', seatId } })
      return
    }
    case 'menu':
      return ui.setState({ sheet: { kind: 'menu', box: message.box } })
    case 'pick':
      return ui.setState({ sheet: { kind: 'pick', holderId: message.holderId } })
    case 'issues':
      return ui.setState({ sheet: { kind: 'issues' } })
    case 'undo':
      return model.undo()
    case 'say':
      return toast(message.text)
    case 'lift':
      return void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium)
  }
}

/**
 * Nền kéo thả. Phần vẽ là một trang web nằm sẵn trong app, còn dữ liệu là của app: trang bị tắt thì dựng
 * lại từ đây, không mất gì.
 */
export function ChartCanvas(props: { top: number; bottom: number; onDrawn: () => void }) {
  const { top, bottom, onDrawn } = props
  const space = useSpace()
  const uri = usePageFile('chart')
  const frame = useRef<FrameHandle>(null)
  /** Trang đang chạy lần thứ mấy. 0 là chưa sẵn sàng. */
  const [ready, setReady] = useState(0)
  const [life, setLife] = useState(0)
  const seen = useRef<{ rev: number; shown?: Chart }>({ rev: 0 })

  const { locale } = useLocale()
  const { theme, reading } = useMe()
  const dark = useDark()
  const editing = useEditing()
  const shown = useShownChart()
  const { directory, holderOf } = useHolders()
  const canUndo = useStore(space.model.store, ({ past }) => past.length > 0)
  const opened = useStore(space.ui, ({ sheet }) => (sheet?.kind === 'seat' ? sheet.seatId : null))

  const send = useCallback((message: ToPage) => {
    frame.current?.run(`window.${PAGE_HEAR}?.(${JSON.stringify(message)});true;`)
  }, [])
  const tell = useCallback(
    (state: Partial<PageState>) => {
      if (ready > 0) send({ type: 'state', state })
    },
    [ready, send],
  )
  const onMessage = useCallback(
    (data: string) => {
      const message = JSON.parse(data) as FromPage
      if (message.type === 'ready') {
        seen.current = { rev: seen.current.rev }
        setReady((now) => now + 1)
      } else hearPage(space, message, seen.current)
    },
    [space],
  )
  const onGone = useCallback(() => {
    setReady(0)
    setLife((now) => now + 1)
  }, [])

  useEffect(() => tell({ locale }), [tell, locale])
  useEffect(() => tell({ theme: { id: theme, dark }, reading }), [tell, theme, dark, reading])
  useEffect(() => tell({ top, bottom }), [tell, top, bottom])
  useEffect(() => tell({ opened }), [tell, opened])
  useEffect(() => tell({ canUndo }), [tell, canUndo])

  const holders = useMemo(() => {
    const listed = new Set(directory.map(({ id }) => id))
    // Bot mà người xem không thấy trong danh bạ: máy chủ vẫn cho biết tên.
    const others = shown.seats
      .map(({ holderId }) => holderOf(holderId))
      .filter((holder) => holder !== undefined)
      .filter(({ id }) => !listed.has(id))
    return [...directory, ...others]
  }, [directory, holderOf, shown])
  const roll = JSON.stringify(holders)
  // Chỉ gửi lại khi danh sách thật sự đổi, không phải mỗi lần kéo một ghế.
  // biome-ignore lint/correctness/useExhaustiveDependencies: `roll` là nội dung của `holders`
  useEffect(() => {
    if (ready === 0) return
    tell({ holders })
    let live = true
    for (const { avatar } of holders) {
      if (!avatar) continue
      faceOf(avatar).then(
        (image) => live && send({ type: 'face', id: avatar, image }),
        () => {},
      )
    }
    return () => {
      live = false
    }
  }, [tell, send, ready, roll])

  const mode = useRef(editing)
  useEffect(() => {
    if (ready === 0) return
    const { current } = seen
    if (current.shown === shown && mode.current === editing) return
    mode.current = editing
    current.shown = shown
    current.rev += 1
    send({ type: 'state', state: { chart: { rev: current.rev, shown, editing } } })
    onDrawn()
  }, [ready, send, shown, editing, onDrawn])

  useEffect(() => {
    space.look = (at) => send({ type: 'look', at })
    return () => {
      space.look = () => {}
    }
  }, [space, send])

  if (!uri) return null
  return <WebFrame key={life} ref={frame} uri={uri} onMessage={onMessage} onGone={onGone} />
}
