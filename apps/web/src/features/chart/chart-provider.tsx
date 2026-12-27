import {
  chartApi,
  createChartStore,
  describeError,
  directoryOf,
  holderFinder,
} from '@simple/chat-core'
import { toast } from '@simple/ui-web'
import { type ReactNode, useEffect, useMemo, useRef } from 'react'
import { useStore } from 'zustand'
import { useChat, useEngine } from '../../app/chat-provider'
import { useLocale } from '../../app/locale'
import { useMe } from '../../app/session'
import { ChartContext, createUi } from './chart-context'

/** Sơ đồ đang mở trên web: đọc, lưu và nghe thay đổi thẳng từ máy chủ. */
export function ChartProvider({ children }: { children: ReactNode }) {
  const { t } = useLocale()
  const engine = useEngine()
  const me = useMe()
  const people = useChat((state) => state.people)
  const agents = useChat((state) => state.agents)
  const canEdit = me.permissions.includes('chart.edit')
  const say = useRef(t)
  say.current = t
  const { model, ui } = useMemo(
    () => ({
      model: createChartStore(chartApi, (error) => toast(describeError(say.current, error))),
      ui: createUi(canEdit),
    }),
    [canEdit],
  )
  const known = useStore(model.store, (state) => state.chart?.holders)
  const directory = useMemo(() => directoryOf(me, people, agents), [me, people, agents])
  const holderOf = useMemo(() => holderFinder(directory, known), [directory, known])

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

  const value = useMemo(
    () => ({ model, ui, canEdit, directory, holderOf }),
    [model, ui, canEdit, directory, holderOf],
  )
  return <ChartContext value={value}>{children}</ChartContext>
}
