import './chart-app.css'
import { ReactFlowProvider } from '@xyflow/react'
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import { createRoot } from 'react-dom/client'
import { useStore } from 'zustand'
import { useAppLook } from '../app-page/app-look'
import { openBridge } from '../app-page/bridge'
import { FixedLocale } from '../app-page/fixed-locale'
import { Canvas } from '../features/chart/canvas'
import { ChartContext, useEditing, useOpened } from '../features/chart/chart-context'
import { Tray } from '../features/chart/tray'
import { useChartView } from '../features/chart/use-view'
import { BottomTools, IssuesChip } from './bottom-bar'
import { appState, faces, hear, listenLook } from './bridge'
import { createMirror, withFaces } from './mirror'

const mirror = createMirror()
/** Thẻ mới chỉ có trên nền sau lần vẽ tới. */
const afterPaint = (action: () => void) =>
  requestAnimationFrame(() => requestAnimationFrame(action))

function Board() {
  const stage = useRef<HTMLDivElement>(null)
  const editing = useEditing()
  const opened = useOpened()
  const { fit, show, showDepartment } = useChartView()
  useEffect(
    () =>
      listenLook((at) =>
        afterPaint(() => {
          if (at === 'all') fit()
          else if ('seatId' in at) show(at.seatId, true)
          else showDepartment(at.departmentId)
        }),
      ),
    [fit, show, showDepartment],
  )
  // Đóng tấm chi tiết lại là thấy ngay ghế vừa mở.
  useEffect(() => {
    if (opened) show(opened)
  }, [opened, show])
  return (
    <div ref={stage} className="absolute inset-0 overflow-hidden">
      <Canvas key={editing ? 'draft' : 'live'} />
      {editing && <Tray root={stage} lead={<IssuesChip />} />}
      <BottomTools />
    </div>
  )
}

function Page() {
  const { chart, locale, theme, reading, holders, top = 0, bottom = 0 } = useStore(appState)
  const images = useStore(faces)
  useAppLook({ theme, reading })
  useLayoutEffect(() => {
    const { style } = document.documentElement
    style.setProperty('--chart-low', `${bottom + 8}px`)
    style.setProperty('--chart-high', `${top + 8}px`)
  }, [top, bottom])
  const value = useMemo(
    () => ({ ...mirror, canEdit: true, ...withFaces(holders ?? [], images) }),
    [holders, images],
  )
  if (!chart || !locale || !theme) return null
  return (
    <FixedLocale locale={locale}>
      <ChartContext value={value}>
        <ReactFlowProvider>
          <Board />
        </ReactFlowProvider>
      </ChartContext>
    </FixedLocale>
  )
}

/**
 * Mở bàn phím ở ô tìm thì iPhone tự đẩy cả trang lên, trong khi app đã báo mép dưới mới. Trả trang về chỗ
 * cũ, nếu không danh sách chui xuống dưới đầu trang của app.
 */
const stay = () => {
  if (window.scrollY !== 0 || window.visualViewport?.offsetTop) window.scrollTo(0, 0)
}
window.addEventListener('scroll', stay)
window.visualViewport?.addEventListener('scroll', stay)
window.visualViewport?.addEventListener('resize', stay)

const root = document.getElementById('root')
if (!root) throw new Error('Thiếu phần tử #root')
createRoot(root).render(<Page />)
openBridge(hear)
