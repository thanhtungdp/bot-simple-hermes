import { dataApi, describeError, type TableRows, toInput } from '@simple/chat-core'
import type { Table } from '@simple/contracts'
import { isFixed } from '@simple/contracts/table-values'
import { type HoldAction, toast } from '@simple/ui-web'
import { useLocale } from '../../app/locale'
import { copyText } from '../../lib/copy'
import { openTab } from './use-sidebar-menu'

/** Thao tác với một dòng, dùng chung cho lưới, thẻ và khung chi tiết. */
export function useRecordActions(props: {
  table: Table
  rows: TableRows
  viewId: string | null
  /** Mở dòng vừa nhân bản, hoặc dòng đang trỏ tới. */
  onOpen: (id: string) => void
  onDeleted?: () => void
}) {
  const { t } = useLocale()
  const { table, rows, viewId, onOpen, onDeleted } = props
  const editable = table.level === 'edit'
  const pathOf = (id: string) => `/data/${table.id}/r/${id}${viewId ? `?v=${viewId}` : ''}`

  const duplicate = async (id: string) => {
    try {
      const { fields } = rows.find(id) ?? (await dataApi.record(table.id, id))
      const copy = Object.fromEntries(
        table.fields
          .filter((field) => !isFixed(field))
          .map((field) => [field.id, toInput(fields[field.id])]),
      )
      const [primary] = table.fields
      const name = primary?.type === 'text' && !primary.locked ? fields[primary.id] : undefined
      if (primary && typeof name === 'string' && name) {
        copy[primary.id] = t('data.copyOf', { name })
      }
      const made = await rows.add(copy)
      if (made) onOpen(made)
    } catch (error) {
      toast(describeError(t, error))
    }
  }
  const remove = async (id: string) => {
    if (!(await rows.remove([id]))) return
    toast(t('data.rowDeleted'))
    onDeleted?.()
  }

  const copyLink = (id: string): HoldAction => ({
    icon: 'link',
    label: t('link.copy'),
    onClick: () => void copyText(t, location.origin + pathOf(id), t('data.linkCopied')),
  })
  const newTab = (id: string): HoldAction => ({
    icon: 'openTab',
    label: t('data.openTab'),
    onClick: () => openTab(pathOf(id)),
  })
  const edits = (id: string): HoldAction[] =>
    editable
      ? [
          { icon: 'duplicate', label: t('data.duplicate'), onClick: () => void duplicate(id) },
          {
            icon: 'trash',
            label: t('data.deleteRow'),
            danger: true,
            onClick: () => void remove(id),
          },
        ]
      : []
  return {
    copyLink,
    /** Trong khung chi tiết, nơi dòng đã mở sẵn. */
    inside: (id: string): HoldAction[] => [newTab(id), ...edits(id)],
    /** Khi bấm chuột phải vào dòng. */
    menu: (id: string, extra: HoldAction[] = []): HoldAction[] => [
      { icon: 'expand', label: t('data.open'), onClick: () => onOpen(id) },
      copyLink(id),
      newTab(id),
      ...extra,
      ...edits(id),
    ],
  }
}
