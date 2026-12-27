import {
  departmentRect,
  originOf,
  type Rect,
  SEAT_HEIGHT,
  SEAT_WIDTH,
  seatRect,
  seatsIn,
} from '@simple/chat-core'
import type { Chart } from '@simple/contracts'
import { getViewportForBounds, useReactFlow, useStoreApi } from '@xyflow/react'
import { useMemo, useRef } from 'react'
import { useColumns } from '../../lib/use-media'
import { useChartModel, useShownChart } from './chart-context'
import type { ChartNode } from './nodes'

export const MIN_ZOOM = 0.15
export const MAX_ZOOM = 1.8
/** Nhỏ hơn mức này thì chưa đọc được tên ghế. */
const READABLE = 0.75
/** Trong app, chữ mở ra phải to gần bằng chữ của app. */
const IN_APP = 0.92
const PANEL_WIDTH = 400
const SMOOTH = { duration: 280 }

function boundsOf(rects: Rect[]) {
  const x = Math.min(...rects.map((rect) => rect.x))
  const y = Math.min(...rects.map((rect) => rect.y))
  return {
    x,
    y,
    width: Math.max(...rects.map((rect) => rect.x + rect.width)) - x,
    height: Math.max(...rects.map((rect) => rect.y + rect.height)) - y,
  }
}

const rectsOf = (chart: Chart) => [
  ...chart.departments.map((item) => departmentRect(chart, item)),
  ...seatsIn(chart, { departmentId: null, teamId: null }).map(seatRect),
]

/** Các cách đưa mắt tới một chỗ trên sơ đồ. */
export function useChartView() {
  const flow = useReactFlow<ChartNode>()
  const store = useStoreApi()
  const chart = useRef<Chart>(useShownChart())
  chart.current = useShownChart()
  const { ui, app } = useChartModel()
  const columns = useRef(useColumns())
  columns.current = useColumns()

  return useMemo(() => {
    const size = () => {
      const { width, height } = store.getState()
      return { width, height, ...ui.getState().hidden }
    }
    const fit = (options = SMOOTH) => {
      const rects = rectsOf(chart.current)
      const { width, height, top, bottom } = size()
      if (rects.length === 0 || !width) return
      const view = getViewportForBounds(boundsOf(rects), width, height, MIN_ZOOM, 1, {
        x: '20px',
        top: `${top + 20}px`,
        bottom: `${bottom + 76}px`,
      })
      void flow.setViewport(view, options)
    }
    return {
      fit,
      /** Điện thoại không đủ chỗ cho cả sơ đồ, nên mở vào ban điều hành ở cỡ chữ đọc được. */
      first: () => {
        const { departments } = chart.current
        const head = departments.find(({ top }) => top) ?? departments[0]
        if (columns.current > 1 || !head) return fit({ duration: 0 })
        const { x, y, width } = departmentRect(chart.current, head)
        const screen = size()
        const zoom = app ? IN_APP : READABLE
        void flow.setViewport({
          x: screen.width / 2 - (x + Math.min(width, screen.width / zoom) / 2) * zoom,
          // Trên web, góc này còn có các nút phóng to, thu nhỏ.
          y: screen.top + (app ? 12 : 64) - y * zoom,
          zoom,
        })
      },
      /** Đưa một ghế vào phần còn nhìn thấy, đã thấy rồi thì đứng yên. */
      show: (seatId: string, near = false) => {
        const seat = chart.current.seats.find(({ id }) => id === seatId)
        if (!seat) return
        const origin = originOf(chart.current, seat)
        const { width, height, ...hidden } = size()
        const { x, y, zoom } = flow.getViewport()
        const covered = columns.current === 2 && !app ? Math.min(PANEL_WIDTH, width) : 0
        const left = (origin.x + seat.x) * zoom + x
        const top = (origin.y + seat.y) * zoom + y
        const seen =
          left >= 0 &&
          top >= hidden.top &&
          left + SEAT_WIDTH * zoom <= width - covered &&
          top + SEAT_HEIGHT * zoom <= height - hidden.bottom
        const next = near ? Math.max(zoom, app ? IN_APP : READABLE) : zoom
        if (seen && next === zoom) return
        void flow.setViewport(
          {
            x: (width - covered) / 2 - (origin.x + seat.x + SEAT_WIDTH / 2) * next,
            y:
              (hidden.top + height - hidden.bottom) / 2 -
              (origin.y + seat.y + SEAT_HEIGHT / 2) * next,
            zoom: next,
          },
          SMOOTH,
        )
      },
      showDepartment: (departmentId: string) => {
        const department = chart.current.departments.find(({ id }) => id === departmentId)
        if (!department) return
        const { width, height, top, bottom } = size()
        const rect = departmentRect(chart.current, department)
        const room = { x: '24px', top: `${top + 24}px`, bottom: `${bottom + 24}px` } as const
        void flow.setViewport(getViewportForBounds(rect, width, height, READABLE, 1, room), SMOOTH)
      },
    }
  }, [flow, store, ui, app])
}
