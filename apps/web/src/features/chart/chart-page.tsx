import { describeError } from '@simple/chat-core'
import { Button, Spinner } from '@simple/ui-web'
import { ReactFlowProvider } from '@xyflow/react'
import { useEffect, useRef, useState } from 'react'
import { useStore } from 'zustand'
import { useLocale } from '../../app/locale'
import { Canvas } from './canvas'
import {
  ChartProvider,
  useChartEdit,
  useChartModel,
  useEditing,
  useOpened,
  useShownChart,
} from './chart-context'
import { ChartHeader } from './chart-header'
import { SeatPanel } from './seat-panel'
import { Start } from './start'
import { Tray } from './tray'
import { useChartView } from './use-view'

/** Ctrl+Z hoặc ⌘Z hoàn tác, trừ khi đang gõ. Esc đóng chi tiết ghế. */
function useKeys() {
  const editing = useEditing()
  const { undo, open } = useChartEdit()
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const typing = (event.target as Element).closest?.('input, textarea, [role="dialog"]')
      if (typing || event.defaultPrevented) return
      if (event.key === 'Escape') open(null)
      const z = event.key.toLowerCase() === 'z' && (event.ctrlKey || event.metaKey)
      if (!editing || !z || event.shiftKey) return
      event.preventDefault()
      undo()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [editing, undo, open])
}

function Board() {
  const { t } = useLocale()
  const { model } = useChartModel()
  const editing = useEditing()
  const opened = useOpened()
  const chart = useStore(model.store, (state) => state.chart)
  const failed = useStore(model.store, (state) => state.failed)
  const shown = useShownChart()
  const stage = useRef<HTMLDivElement>(null)
  const { show } = useChartView()
  const [blank, setBlank] = useState(false)
  useKeys()

  // Bảng chi tiết vừa mở có thể che mất ghế, chờ nền vẽ đổi cỡ xong rồi mới đưa ghế ra.
  useEffect(() => {
    if (!opened) return
    const timer = setTimeout(() => show(opened), 80)
    return () => clearTimeout(timer)
  }, [opened, show])

  if (!chart) {
    return (
      <div className="grid h-full place-items-center text-accent">
        {failed ? (
          <div className="flex flex-col items-center gap-3 text-ink">
            <p>{describeError(t, failed)}</p>
            <Button variant="secondary" onClick={() => void model.load()}>
              {t('common.retry')}
            </Button>
          </div>
        ) : (
          <Spinner size={32} />
        )}
      </div>
    )
  }
  const empty = shown.departments.length === 0 && shown.seats.length === 0
  // Bản đang dùng còn trống mà bản nháp đã có thì chỉ nói là chưa công bố, không mời làm lại.
  const drafted = Boolean(chart.draft && chart.draft.departments.length + chart.draft.seats.length)
  return (
    <>
      <ChartHeader />
      <div className="relative flex min-h-0 flex-1">
        <div ref={stage} className="wall relative min-w-0 flex-1 overflow-hidden">
          {empty && !editing && drafted ? (
            <p className="grid h-full place-items-center p-6 text-center text-muted">
              {t('chart.none')}
            </p>
          ) : empty && !blank ? (
            <Start onEmpty={() => setBlank(true)} />
          ) : (
            <>
              <Canvas key={editing ? 'draft' : 'live'} />
              {editing && <Tray root={stage} />}
            </>
          )}
        </div>
        <SeatPanel />
      </div>
    </>
  )
}

/** Sơ đồ tổ chức: các bộ phận nằm phẳng trên một nền rộng, kéo thả tự do. */
export default function ChartPage() {
  return (
    <main className="pane flex h-full min-w-0 flex-1 flex-col">
      <ChartProvider>
        <ReactFlowProvider>
          <Board />
        </ReactFlowProvider>
      </ChartProvider>
    </main>
  )
}
