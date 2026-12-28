import { dataApi, describeError } from '@simple/chat-core'
import type { Field, Table, View, ViewConfig } from '@simple/contracts'
import { toast } from '@simple/ui-web'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useLocale } from '../../app/locale'
import { useDataStore } from './use-data'

const SAVE_MS = 700

/** Bỏ các chỗ còn nhắc tới cột vừa bị xóa, nếu không thì máy chủ không nhận cả lần lưu. */
function alive(config: ViewConfig, fields: readonly Field[]): ViewConfig {
  const has = (id: string) => fields.some((field) => field.id === id)
  const { filter, sorts, groups, by, until, tint } = config
  return {
    ...config,
    filter: { ...filter, conditions: filter.conditions.filter(({ field }) => has(field)) },
    sorts: sorts.filter(({ field }) => has(field)),
    groups: groups?.filter(({ field }) => has(field)),
    by: by && has(by) ? by : undefined,
    until: until && !has(until) ? null : until,
    tint: tint && !has(tint) ? null : tint,
  }
}

/**
 * Bộ lọc, cách sắp xếp và độ rộng cột của cách xem đang mở. Người được sửa thì lưu cho mọi người,
 * người chỉ xem thì đổi trên máy mình thôi.
 */
export function useViewConfig(table: Table, view: View) {
  const { t } = useLocale()
  const store = useDataStore()
  const [config, setConfig] = useState(view.config)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const unsaved = useRef<ViewConfig>(undefined)
  const fields = useRef(table.fields)
  fields.current = table.fields
  const shared = table.level === 'edit'

  const save = useCallback(async () => {
    clearTimeout(timer.current)
    const next = unsaved.current
    if (!next) return
    unsaved.current = undefined
    try {
      const saved = await dataApi.updateView(view.id, { config: alive(next, fields.current) })
      const current = store.store.getState().tables[table.id]
      if (current) {
        store.keep({
          ...current,
          views: current.views.map((item) => (item.id === saved.id ? saved : item)),
        })
      }
    } catch (error) {
      toast(describeError(t, error))
    }
  }, [store, table.id, view.id, t])

  // Người khác vừa sửa cách xem này. Mình đang sửa dở thì giữ phần của mình.
  useEffect(() => {
    if (shared && !unsaved.current) setConfig(view.config)
  }, [view.config, shared])
  // Rời đi khi chưa kịp lưu thì lưu nốt.
  useEffect(() => () => void save(), [save])

  const change = useCallback(
    (part: Partial<ViewConfig>) => {
      setConfig((current) => {
        const next = { ...current, ...part }
        if (shared) unsaved.current = next
        return next
      })
      if (!shared) return
      clearTimeout(timer.current)
      timer.current = setTimeout(save, SAVE_MS)
    },
    [shared, save],
  )
  return { config, change }
}
