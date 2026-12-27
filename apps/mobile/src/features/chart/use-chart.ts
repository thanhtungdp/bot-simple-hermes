import {
  describeError,
  directoryOf,
  EMPTY_CHART,
  holderFinder,
  issuePlaces,
  issuesOf,
} from '@simple/chat-core'
import type { Chart } from '@simple/contracts'
import { useEffect, useMemo } from 'react'
import { AppState } from 'react-native'
import { useStore } from 'zustand'
import { useChat, useEngine } from '../../state/chat'
import { useLocale } from '../../state/locale'
import { useMe } from '../../state/session'
import { toast } from '../../ui/toast'
import { type ChartSheet, type ChartSpace, chartSpaceOf } from './chart-space'

export const useSpace = (): ChartSpace => chartSpaceOf(useEngine())
export const useCanEdit = () => useMe().permissions.includes('chart.edit')

export function useEditing() {
  const editing = useStore(useSpace().ui, (state) => state.editing)
  return useCanEdit() && editing
}

/** Bản đang hiện trên màn hình: bản nháp khi sửa, bản đang dùng khi xem. */
export function useShownChart(): Chart {
  const chart = useStore(useSpace().model.store, (state) => state.chart)
  return (useEditing() ? chart?.draft : chart?.live) ?? EMPTY_CHART
}

/** Mọi người và bot xếp được vào ghế, và cách tìm theo mã. */
export function useHolders() {
  const me = useMe()
  const people = useChat((state) => state.people)
  const agents = useChat((state) => state.agents)
  const known = useStore(useSpace().model.store, (state) => state.chart?.holders)
  return useMemo(() => {
    const directory = directoryOf(me, people, agents)
    return { directory, holderOf: holderFinder(directory, known) }
  }, [me, people, agents, known])
}

export function useIssues() {
  const chart = useShownChart()
  const { holderOf } = useHolders()
  return useMemo(
    () => issuePlaces(issuesOf(chart, (id) => holderOf(id)?.kind === 'bot')),
    [chart, holderOf],
  )
}

/** Luôn sửa trên bản nháp mới nhất, để hai việc liền nhau không đè lên nhau. */
export function useChartEdit() {
  const space = useSpace()
  return useMemo(() => {
    const { model, ui } = space
    return {
      edit: (change: (chart: Chart) => Chart, group?: string) =>
        model.change(change(model.store.getState().chart?.draft ?? EMPTY_CHART), group),
      open: (sheet: ChartSheet | null) => ui.setState({ sheet }),
      close: () => ui.setState({ sheet: null }),
    }
  }, [space])
}

/** Đọc sơ đồ khi mở mục này, nghe thay đổi từ máy chủ, và lưu nốt khi rời app. */
export function useChartSync() {
  const engine = useEngine()
  const space = useSpace()
  const { t } = useLocale()
  useEffect(() => {
    space.onProblem = (error) => toast(describeError(t, error))
  }, [space, t])
  useEffect(() => {
    const { model } = space
    void model.load()
    const stop = engine.onData((event) => {
      if (event.type === 'chart') model.hear(event.version)
      if (event.type === 'resync') void model.load()
    })
    const app = AppState.addEventListener('change', (state) => {
      if (state !== 'active') void model.flush()
    })
    return () => {
      stop()
      app.remove()
      void model.flush()
    }
  }, [engine, space])
}
