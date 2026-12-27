import {
  type Box,
  type ChatEngine,
  chartApi,
  createChartStore,
  dataStoreOf,
  type ToPage,
} from '@simple/chat-core'
import type { ChartState } from '@simple/contracts'
import { createStore } from 'zustand/vanilla'

/** Tấm trượt đang mở trên sơ đồ. */
export type ChartSheet =
  | { kind: 'seat'; seatId: string }
  | { kind: 'menu'; box: Box }
  | { kind: 'rename'; box: Box }
  | { kind: 'addTeam'; departmentId: string }
  | { kind: 'addDepartment' }
  | { kind: 'pick'; holderId: string }
  | { kind: 'add' | 'issues' | 'publish' }

interface ChartUi {
  editing: boolean
  sheet: ChartSheet | null
  /** Đã chọn bắt đầu từ trống, nên hiện nền vẽ dù chưa có gì. */
  blank: boolean
}

export type LookAt = Extract<ToPage, { type: 'look' }>['at']

const MEMORY = 'chart'

/** Sơ đồ và những gì đang mở. Gập máy hay đổi mục vẫn giữ nguyên. */
function createSpace(engine: ChatEngine) {
  const data = dataStoreOf(engine)
  const space = {
    /** Báo lỗi bằng ngôn ngữ đang chọn, do mục Sơ đồ đặt. */
    onProblem: (_error: unknown) => {},
    /** Đưa mắt tới một chỗ trên nền, do trang đang mở đặt. */
    look: (_at: LookAt) => {},
  }
  const model = createChartStore(chartApi, (error) => space.onProblem(error), {
    read: async () => (await data.recall<ChartState>(MEMORY))[0],
    write: (chart) => data.remember(MEMORY, chart),
  })
  const ui = createStore<ChartUi>(() => ({ editing: true, sheet: null, blank: false }))
  return Object.assign(space, { model, ui })
}
export type ChartSpace = ReturnType<typeof createSpace>

const spaces = new WeakMap<ChatEngine, ChartSpace>()

export function chartSpaceOf(engine: ChatEngine): ChartSpace {
  const known = spaces.get(engine) ?? createSpace(engine)
  spaces.set(engine, known)
  return known
}
