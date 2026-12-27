import type { Chart, ChartState } from '@simple/contracts'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { ApiError } from '../api'
import { createChartStore } from './store'

const chart = (name: string): Chart => ({
  departments: [{ id: name, name, color: 'blue', top: false, x: 0, y: 0, teams: [] }],
  seats: [],
})
const EMPTY: Chart = { departments: [], seats: [] }

function server() {
  let state: ChartState = {
    live: EMPTY,
    draft: EMPTY,
    holders: [],
    version: 0,
    publishedAt: null,
  }
  const api = {
    read: vi.fn(async () => state),
    save: vi.fn(async (draft: Chart, version: number) => {
      if (version !== state.version) throw new ApiError(409, 'conflict', 'Người khác vừa sửa')
      state = { ...state, draft, version: version + 1 }
      return { version: state.version }
    }),
    publish: vi.fn(async (version: number) => {
      if (version !== state.version) throw new ApiError(409, 'conflict', 'Người khác vừa sửa')
      state = { ...state, live: state.draft ?? EMPTY, version: version + 1, publishedAt: 'x' }
      return { version: state.version, publishedAt: 'x' }
    }),
  }
  return { api, now: () => state }
}

beforeEach(() => {
  vi.useFakeTimers()
})
afterEach(() => {
  vi.useRealTimers()
})

it('gom nhiều thao tác vào một lần lưu, hoàn tác cũng được lưu', async () => {
  const { api, now } = server()
  const { store, load, change, undo } = createChartStore(api, vi.fn())
  await load()
  change(chart('a'))
  change(chart('b'))
  expect(store.getState().saving).toBe('waiting')
  await vi.advanceTimersByTimeAsync(600)
  expect(api.save).toHaveBeenCalledTimes(1)
  expect(now().draft).toEqual(chart('b'))
  expect(store.getState()).toMatchObject({ saving: 'saved', chart: { version: 1 } })
  undo()
  await vi.advanceTimersByTimeAsync(600)
  expect(now().draft).toEqual(chart('a'))
})

it('gõ liền một ô là một bước hoàn tác', async () => {
  const { api } = server()
  const { store, load, change, undo } = createChartStore(api, vi.fn())
  await load()
  change(chart('a'))
  for (const name of ['k', 'kh', 'kho']) change(chart(name), 'tên')
  expect(store.getState().past).toHaveLength(2)
  undo()
  expect(store.getState().chart?.draft).toEqual(chart('a'))
})

it('người khác vừa sửa thì báo và tải bản mới, không đè lên', async () => {
  const { api, now } = server()
  const problem = vi.fn()
  const { store, load, change } = createChartStore(api, problem)
  await load()
  await api.save(chart('của người kia'), 0)
  change(chart('của mình'))
  await vi.advanceTimersByTimeAsync(600)
  expect(problem).toHaveBeenCalledOnce()
  expect(now().draft).toEqual(chart('của người kia'))
  expect(store.getState()).toMatchObject({
    saving: 'saved',
    chart: { draft: chart('của người kia'), version: 1 },
  })
})

it('mất mạng thì giữ thay đổi và tự lưu lại', async () => {
  const { api, now } = server()
  const problem = vi.fn()
  const { store, load, change } = createChartStore(api, problem)
  await load()
  api.save.mockRejectedValueOnce(new Error('mất mạng'))
  change(chart('a'))
  await vi.advanceTimersByTimeAsync(600)
  expect(store.getState().saving).toBe('stuck')
  await vi.advanceTimersByTimeAsync(5100)
  expect(now().draft).toEqual(chart('a'))
  expect(store.getState().saving).toBe('saved')
  expect(problem).not.toHaveBeenCalled()
})

it('công bố thì lưu phần còn dở trước, lời báo của chính mình không làm tải lại', async () => {
  const { api, now } = server()
  const { store, load, change, publish, hear } = createChartStore(api, vi.fn())
  await load()
  change(chart('a'))
  await publish()
  expect(now().live).toEqual(chart('a'))
  hear(now().version)
  expect(api.read).toHaveBeenCalledTimes(1)
  hear(now().version + 1)
  expect(api.read).toHaveBeenCalledTimes(2)
  expect(store.getState().past).toEqual([])
})

it('mở lại là thấy sơ đồ lần trước, kể cả khi mất mạng', async () => {
  const { api, now } = server()
  let kept: ChartState | undefined
  const memory = {
    read: async () => kept,
    write: (state: ChartState) => {
      kept = state
    },
  }
  const first = createChartStore(api, vi.fn(), memory)
  await first.load()
  first.change(chart('a'))
  await vi.advanceTimersByTimeAsync(600)
  expect(kept).toEqual(now())

  api.read.mockRejectedValue(new Error('mất mạng'))
  const second = createChartStore(api, vi.fn(), memory)
  await second.load()
  await vi.advanceTimersByTimeAsync(0)
  expect(second.store.getState().chart).toEqual(now())
})
