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
import { useShownChart } from './chart-context'
import type { ChartNode } from './nodes'

export const MIN_ZOOM = 0.15
export const MAX_ZOOM = 1.8
/** Nhỏ hơn mức này thì chưa đọc được tên ghế. */
const READABLE = 0.75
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
  const columns = useRef(useColumns())
  columns.current = useColumns()

  return useMemo(() => {
    const size = () => {
      const { width, height } = store.getState()
      return { width, height }
    }
    const fit = (options = SMOOTH) => {
      const rects = rectsOf(chart.current)
      const { width, height } = size()
      if (rects.length === 0 || !width) return
      const view = getViewportForBounds(boundsOf(rects), width, height, MIN_ZOOM, 1, {
        x: '20px',
        top: '20px',
        bottom: '76px',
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
        void flow.setViewport({
          x: size().width / 2 - (x + Math.min(width, size().width / READABLE) / 2) * READABLE,
          y: 64 - y * READABLE,
          zoom: READABLE,
        })
      },
      /** Đưa một ghế vào phần còn nhìn thấy, đã thấy rồi thì đứng yên. */
      show: (seatId: string, near = false) => {
        const seat = chart.current.seats.find(({ id }) => id === seatId)
        if (!seat) return
        const origin = originOf(chart.current, seat)
        const { width, height } = size()
        const { x, y, zoom } = flow.getViewport()
        const covered = columns.current === 2 ? Math.min(PANEL_WIDTH, width) : 0
        const left = (origin.x + seat.x) * zoom + x
        const top = (origin.y + seat.y) * zoom + y
        const seen =
          left >= 0 &&
          top >= 0 &&
          left + SEAT_WIDTH * zoom <= width - covered &&
          top + SEAT_HEIGHT * zoom <= height
        const next = near ? Math.max(zoom, READABLE) : zoom
        if (seen && next === zoom) return
        void flow.setViewport(
          {
            x: (width - covered) / 2 - (origin.x + seat.x + SEAT_WIDTH / 2) * next,
            y: height / 2 - (origin.y + seat.y + SEAT_HEIGHT / 2) * next,
            zoom: next,
          },
          SMOOTH,
        )
      },
      showDepartment: (departmentId: string) => {
        const department = chart.current.departments.find(({ id }) => id === departmentId)
        if (!department) return
        const { width, height } = size()
        const rect = departmentRect(chart.current, department)
        void flow.setViewport(getViewportForBounds(rect, width, height, READABLE, 1, 0.1), SMOOTH)
      },
    }
  }, [flow, store])
}
