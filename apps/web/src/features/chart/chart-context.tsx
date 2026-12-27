import {
  type Box,
  type ChartStore,
  EMPTY_CHART,
  type Holder,
  type HolderOf,
} from '@simple/chat-core'
import type { Chart } from '@simple/contracts'
import { toast } from '@simple/ui-web'
import { createContext, useContext, useMemo } from 'react'
import { useStore } from 'zustand'
import { createStore } from 'zustand/vanilla'

interface ChartUi {
  editing: boolean
  /** Ghế đang mở chi tiết. */
  opened: string | null
  /** Phần nền bị đầu trang, thanh dưới và tấm trượt của app che mất. Trên web không có gì che. */
  hidden: { top: number; bottom: number }
}

export const createUi = (editing: boolean) =>
  createStore<ChartUi>(() => ({ editing, opened: null, hidden: { top: 0, bottom: 0 } }))

/** Trong app thì các bảng chọn và lời báo là của app, trang này chỉ vẽ nền kéo thả. */
export interface ChartApp {
  say: (text: string) => void
  menu: (box: Box) => void
  /** Chọn ghế cho một người chưa có ghế. */
  pick: (holderId: string) => void
}

export interface ChartModel {
  model: ChartStore
  ui: ReturnType<typeof createUi>
  canEdit: boolean
  /** Mọi người và bot xếp được vào ghế. */
  directory: Holder[]
  holderOf: HolderOf
  app?: ChartApp
}

export const ChartContext = createContext<ChartModel | null>(null)

export function useChartModel(): ChartModel {
  const value = useContext(ChartContext)
  if (!value) throw new Error('Thiếu ChartProvider')
  return value
}

export const useEditing = () => useStore(useChartModel().ui, (state) => state.editing)
export const useOpened = () => useStore(useChartModel().ui, (state) => state.opened)
export const useSay = () => useChartModel().app?.say ?? toast

/** Bản đang hiện trên màn hình: bản nháp khi sửa, bản đang dùng khi xem. */
export function useShownChart(): Chart {
  const { model } = useChartModel()
  const editing = useEditing()
  const chart = useStore(model.store, (state) => state.chart)
  return (editing ? chart?.draft : chart?.live) ?? EMPTY_CHART
}

/**
 * Các thao tác sửa. Luôn sửa trên bản nháp mới nhất, để hai việc liền nhau không đè lên nhau.
 */
export function useChartEdit() {
  const { model, ui } = useChartModel()
  return useMemo(() => {
    const read = () => model.store.getState().chart?.draft ?? EMPTY_CHART
    return {
      read,
      edit: (change: (chart: Chart) => Chart, group?: string) =>
        model.change(change(read()), group),
      undo: model.undo,
      open: (opened: string | null) => ui.setState({ opened }),
    }
  }, [model, ui])
}
