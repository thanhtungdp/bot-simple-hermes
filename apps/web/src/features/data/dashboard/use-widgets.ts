import { dataApi, localToday } from '@simple/chat-core'
import type { Period, Widget, WidgetConfig, WidgetData } from '@simple/contracts'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useEngine } from '../../../app/chat-provider'

/** Giữ lại để quay về trang tổng quan là thấy ngay, rồi mới tải số mới. */
const lists = new Map<string, Widget[]>()
const figures = new Map<string, WidgetData>()
const MAX_KEPT = 300
/** Nhiều người sửa liên tục thì gom lại, không tính lại theo từng ô vừa gõ. */
const CALM_MS = 2_000

/** Chỉ nhận câu trả lời của lần hỏi cuối. */
function useLatest() {
  const last = useRef(0)
  return useCallback(async <T>(ask: () => Promise<T>): Promise<T | undefined> => {
    last.current += 1
    const mine = last.current
    try {
      const answer = await ask()
      return mine === last.current ? answer : undefined
    } catch (error) {
      if (mine === last.current) throw error
      return undefined
    }
  }, [])
}

export function useWidgets(baseId: string) {
  const engine = useEngine()
  const latest = useLatest()
  const [items, setItems] = useState(() => lists.get(baseId))
  const [error, setError] = useState<unknown>()
  /** Tăng lên là mọi ô tính lại. */
  const [stamp, setStamp] = useState(0)
  const put = useCallback(
    (next: Widget[]) => {
      lists.set(baseId, next)
      setItems(next)
      setError(undefined)
    },
    [baseId],
  )
  const reload = useCallback(async () => {
    try {
      const found = await latest(() => dataApi.widgets(baseId))
      if (found) put(found.items)
    } catch (failure) {
      setError(failure)
    }
  }, [baseId, latest, put])
  useEffect(() => {
    void reload()
    let timer: ReturnType<typeof setTimeout> | undefined
    const stop = engine.onData((event) => {
      if (event.type === 'tables' || event.type === 'resync') void reload()
      if (!['records', 'tables', 'resync'].includes(event.type) || timer) return
      timer = setTimeout(() => {
        timer = undefined
        setStamp((value) => value + 1)
      }, CALM_MS)
    })
    return () => {
      clearTimeout(timer)
      stop()
    }
  }, [engine, reload])
  return { items, error, stamp, put, reload }
}

export function useFigures(widget: Widget, period: Period, stamp: number) {
  const latest = useLatest()
  // Đổi cách tính là số cũ không còn đúng, còn đổi tên hay đổi chỗ thì vẫn dùng được.
  const { name: _name, position: _position, ...rest } = widget
  const key = JSON.stringify([rest, period])
  const [state, setState] = useState<{ key: string; data?: WidgetData; error?: unknown }>(() => ({
    key,
    data: figures.get(key),
  }))
  useEffect(() => {
    latest(() => dataApi.widgetData(widget.id, { period, today: localToday() })).then(
      (data) => {
        if (!data) return
        if (figures.size > MAX_KEPT) figures.clear()
        figures.set(key, data)
        setState({ key, data })
      },
      (error) => setState((old) => ({ ...old, key, error })),
    )
  }, [latest, widget.id, period, key, stamp])
  return { ...state, stale: state.key !== key }
}

/** Tính thử ô đang sửa, chờ người dùng ngừng tay mới hỏi máy chủ. */
export function usePreview(baseId: string, widget: WidgetConfig, period: Period, ready: boolean) {
  const latest = useLatest()
  const [state, setState] = useState<{ data?: WidgetData; for?: WidgetConfig; error?: unknown }>({})
  const { name: _name, ...rest } = widget
  const key = JSON.stringify(rest)
  useEffect(() => {
    if (!ready) return
    const asked: WidgetConfig = { ...JSON.parse(key), name: '…' }
    const timer = setTimeout(() => {
      latest(() =>
        dataApi.previewWidget(baseId, { widget: asked, period, today: localToday() }),
      ).then(
        (data) => data && setState({ data, for: asked }),
        (error) => setState({ error }),
      )
    }, 250)
    return () => clearTimeout(timer)
  }, [latest, baseId, key, period, ready])
  return state
}
