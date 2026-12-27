import type { Chart, ChartState } from '@simple/contracts'
import { createStore } from 'zustand/vanilla'
import { ApiError } from '../api'
import { NetworkError } from '../transport'
import type { chartApi } from './api'

const UNDO_STEPS = 50
/** Gom các thao tác liền nhau vào một lần lưu. */
const SAVE_AFTER_MS = 500
/** Mất mạng thì tự lưu lại sau ngần này. */
const RETRY_MS = 5000

export interface ChartView {
  chart: ChartState | undefined
  /** Lỗi khi mở sơ đồ. */
  failed: unknown
  /** Các bản nháp trước đó, để hoàn tác. */
  past: Chart[]
  /** `waiting` là còn thay đổi chưa lên máy chủ, `stuck` là đã thử mà chưa được. */
  saving: 'saved' | 'waiting' | 'stuck'
}

export type ChartStore = ReturnType<typeof createChartStore>

/** Nơi nhớ sơ đồ xem lần trước, để mở lại là thấy ngay cả khi mất mạng. */
export interface ChartMemory {
  read: () => Promise<ChartState | undefined>
  write: (chart: ChartState) => void
}

/**
 * Giữ sơ đồ đang mở. Bản nháp đổi ngay trên màn hình rồi mới lưu, mỗi lần chỉ có một lời gọi lưu đang
 * chạy. `onProblem` báo việc người dùng cần biết: người khác vừa sửa, hoặc máy chủ không nhận.
 */
export function createChartStore(
  api: typeof chartApi,
  onProblem: (error: unknown) => void,
  memory?: ChartMemory,
) {
  const store = createStore<ChartView>(() => ({
    chart: undefined,
    failed: undefined,
    past: [],
    saving: 'saved',
  }))
  const { getState, setState } = store
  let timer: ReturnType<typeof setTimeout> | undefined
  let running: Promise<void> | undefined
  let lastGroup: string | undefined
  /** Số phiên bản mới nhất nghe được từ máy chủ. */
  let heard = 0

  const recall = async () => {
    const chart = await memory?.read().catch(() => undefined)
    if (chart && !getState().chart) setState({ chart })
  }
  if (memory) {
    store.subscribe(({ chart, saving }, before) => {
      if (chart && saving === 'saved' && (chart !== before.chart || before.saving !== 'saved'))
        memory.write(chart)
    })
  }

  const load = async () => {
    if (!getState().chart) void recall()
    try {
      const chart = await api.read()
      // Trong lúc tải người dùng đã sửa tiếp thì giữ phần đang sửa, lần lưu sau sẽ biết có đụng không.
      if (getState().saving !== 'saved') return
      setState({ chart, failed: undefined, past: [] })
    } catch (failed) {
      if (getState().chart) onProblem(failed)
      else setState({ failed })
    }
  }

  const saveNow = async () => {
    const sent = getState().chart
    if (!sent?.draft || getState().saving === 'saved') return
    try {
      const { version } = await api.save(sent.draft, sent.version)
      setState(({ chart }) => ({
        chart: chart && { ...chart, version },
        saving: chart?.draft === sent.draft ? 'saved' : 'waiting',
      }))
    } catch (error) {
      const refused = error instanceof ApiError && error.status < 500 && error.status !== 429
      if (!refused) {
        setState({ saving: 'stuck' })
        plan(RETRY_MS)
        return
      }
      onProblem(error)
      setState({ saving: 'saved' })
      await load()
    }
  }

  const flush = async () => {
    clearTimeout(timer)
    timer = undefined
    while (running) await running
    if (getState().saving === 'saved') return
    running = saveNow().finally(() => {
      running = undefined
    })
    await running
    const { chart, saving } = getState()
    if (saving === 'waiting' && !timer) plan(SAVE_AFTER_MS)
    if (saving === 'saved' && chart && heard > chart.version) await load()
  }
  const plan = (after: number) => {
    clearTimeout(timer)
    timer = setTimeout(() => void flush(), after)
  }

  const put = (draft: Chart, past: Chart[]) => {
    const { chart } = getState()
    if (!chart?.draft) return
    setState({ chart: { ...chart, draft }, past, saving: 'waiting' })
    plan(SAVE_AFTER_MS)
  }

  return {
    store,
    load,
    flush,
    /** Đổi bản nháp, còn hoàn tác được. Những lần liền nhau có cùng `group`, như gõ chữ, là một bước. */
    change: (draft: Chart, group?: string) => {
      const { chart, past } = getState()
      if (!chart?.draft || draft === chart.draft) return
      const same = group !== undefined && group === lastGroup && past.length > 0
      lastGroup = group
      put(draft, same ? past : [...past, chart.draft].slice(-UNDO_STEPS))
    },
    undo: () => {
      lastGroup = undefined
      const { past } = getState()
      const last = past.at(-1)
      if (last) put(last, past.slice(0, -1))
    },
    publish: async () => {
      await flush()
      const { chart, saving } = getState()
      if (!chart?.draft) return
      if (saving !== 'saved') throw new NetworkError('network')
      const { version, publishedAt } = await api.publish(chart.version)
      setState({ chart: { ...chart, live: chart.draft, version, publishedAt }, past: [] })
    },
    /** Máy chủ báo sơ đồ vừa đổi. Lời báo về chính lần lưu của mình thì bỏ qua. */
    hear: (version: number) => {
      heard = Math.max(heard, version)
      const { chart, saving } = getState()
      if (chart && saving === 'saved' && !running && version > chart.version) void load()
    },
  }
}
