import { type ChartStore, chartApi, createChartStore, describeError } from '@simple/chat-core'
import type { Chart } from '@simple/contracts'
import { toast } from '@simple/ui-web'
import { createContext, type ReactNode, useContext, useEffect, useMemo, useRef } from 'react'
import { useStore } from 'zustand'
import { createStore } from 'zustand/vanilla'
import { useEngine } from '../../app/chat-provider'
import { useLocale } from '../../app/locale'
import { useMe } from '../../app/session'

interface ChartUi {
  editing: boolean
  /** Ghế đang mở chi tiết. */
  opened: string | null
}

const createUi = (editing: boolean) => createStore<ChartUi>(() => ({ editing, opened: null }))

interface ChartModel {
  model: ChartStore
  ui: ReturnType<typeof createUi>
  canEdit: boolean
}

const Context = createContext<ChartModel | null>(null)
const EMPTY: Chart = { departments: [], seats: [] }

export function ChartProvider({ children }: { children: ReactNode }) {
  const { t } = useLocale()
  const engine = useEngine()
  const canEdit = useMe().permissions.includes('chart.edit')
  const say = useRef(t)
  say.current = t
  const value = useMemo(
    () => ({
      model: createChartStore(chartApi, (error) => toast(describeError(say.current, error))),
      ui: createUi(canEdit),
      canEdit,
    }),
    [canEdit],
  )
  const { model } = value

  useEffect(() => {
    void model.load()
    const stop = engine.onData((event) => {
      if (event.type === 'chart') model.hear(event.version)
      if (event.type === 'resync') void model.load()
    })
    const flush = () => void model.flush()
    window.addEventListener('pagehide', flush)
    return () => {
      stop()
      window.removeEventListener('pagehide', flush)
      flush()
    }
  }, [engine, model])

  return <Context value={value}>{children}</Context>
}

export function useChartModel(): ChartModel {
  const value = useContext(Context)
  if (!value) throw new Error('Thiếu ChartProvider')
  return value
}

export const useEditing = () => useStore(useChartModel().ui, (state) => state.editing)
export const useOpened = () => useStore(useChartModel().ui, (state) => state.opened)

/** Bản đang hiện trên màn hình: bản nháp khi sửa, bản đang dùng khi xem. */
export function useShownChart(): Chart {
  const { model } = useChartModel()
  const editing = useEditing()
  const chart = useStore(model.store, (state) => state.chart)
  return (editing ? chart?.draft : chart?.live) ?? EMPTY
}

/**
 * Các thao tác sửa. Luôn sửa trên bản nháp mới nhất, để hai việc liền nhau không đè lên nhau.
 */
export function useChartEdit() {
  const { model, ui } = useChartModel()
  return useMemo(() => {
    const read = () => model.store.getState().chart?.draft ?? EMPTY
    return {
      read,
      edit: (change: (chart: Chart) => Chart, group?: string) =>
        model.change(change(read()), group),
      undo: model.undo,
      open: (opened: string | null) => ui.setState({ opened }),
    }
  }, [model, ui])
}
