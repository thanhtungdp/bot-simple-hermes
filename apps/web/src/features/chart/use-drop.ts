import {
  type Box,
  boxAt,
  boxName,
  dropDepartment,
  dropSeat,
  dropTeam,
  SEAT_HEIGHT,
  SEAT_WIDTH,
  sameBox,
  teamTarget,
} from '@simple/chat-core'
import type { Chart } from '@simple/contracts'
import { toast } from '@simple/ui-web'
import { type RefObject, useMemo } from 'react'
import { useLocale } from '../../app/locale'
import { useChartEdit } from './chart-context'
import { boxKey } from './nodes'

export interface Dropped {
  id: string
  /** Góc trái trên, tính trên nền. */
  x: number
  y: number
}

const NOWHERE: Box = { departmentId: null, teamId: null }

/** Khung sẽ nhận thứ đang kéo nếu thả ở đây. */
function targetOf(chart: Chart, { id, x, y }: Dropped): Box {
  if (chart.seats.some((seat) => seat.id === id)) {
    return boxAt(chart, x + SEAT_WIDTH / 2, y + SEAT_HEIGHT / 2)
  }
  if (chart.departments.some((department) => department.id === id)) return NOWHERE
  return { departmentId: teamTarget(chart, id, x, y), teamId: null }
}

function dropOne(chart: Chart, { id, x, y }: Dropped): Chart {
  if (chart.seats.some((seat) => seat.id === id)) return dropSeat(chart, id, x, y)
  if (chart.departments.some((department) => department.id === id)) {
    return dropDepartment(chart, id, x, y)
  }
  return dropTeam(chart, id, x, y)
}

/** Tô khung hoặc ghế sắp nhận. Đổi thẳng trên trang để kéo luôn mượt, không vẽ lại cả sơ đồ. */
export function markTarget(root: Element | null, selector: string | null) {
  const next = selector ? root?.querySelector(selector) : null
  for (const element of root?.querySelectorAll('[data-target]') ?? []) {
    if (element !== next) element.removeAttribute('data-target')
  }
  next?.setAttribute('data-target', '')
}

/** Việc chung của kéo bằng chuột và bằng ngón tay. */
export function useDrop(root: RefObject<HTMLElement | null>) {
  const { t } = useLocale()
  const { edit, read } = useChartEdit()
  return useMemo(() => {
    const busy = (on: boolean) => root.current?.toggleAttribute('data-busy', on)
    return {
      start: () => busy(true),
      over: (item: Dropped) => {
        const { departmentId, teamId } = targetOf(read(), item)
        markTarget(
          root.current,
          departmentId ? `[data-box="${boxKey(departmentId, teamId)}"]` : null,
        )
      },
      cancel: () => {
        busy(false)
        markTarget(root.current, null)
      },
      drop: (items: Dropped[]) => {
        busy(false)
        markTarget(root.current, null)
        const before = read()
        edit((chart) => items.reduce(dropOne, chart))
        const after = read()
        const [only] = items
        const from = before.seats.find(({ id }) => id === only?.id)
        const to = after.seats.find(({ id }) => id === only?.id)
        if (items.length !== 1 || !from || !to || sameBox(from, to)) return
        toast(
          to.departmentId
            ? t('chart.moved', { name: to.title, to: boxName(after, to) })
            : t('chart.movedOut', { name: to.title }),
        )
      },
    }
  }, [root, t, edit, read])
}
