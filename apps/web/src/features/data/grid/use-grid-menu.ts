import { cellText, type TableRows } from '@simple/chat-core'
import type { Field } from '@simple/contracts'
import { type HoldAction, useContextMenu } from '@simple/ui-web'
import { useLocale } from '../../../app/locale'
import { copyText } from '../../../lib/copy'
import { useNameOf } from '../use-data'
import { boxOf, type Selection, single } from './selection'

/** Bấm chuột phải hoặc giữ tay vào một ô. Đang chọn nhiều dòng thì thao tác cho cả vùng. */
export function useGridMenu(props: {
  rows: TableRows
  fields: readonly Field[]
  selection: Selection | null
  editable: boolean
  onSelect: (next: Selection) => void
  onRemovePicked: () => void
  actionsOf: (id: string, extra: HoldAction[]) => HoldAction[]
}) {
  const { t, locale } = useLocale()
  const nameOf = useNameOf()
  const { rows, fields, selection, editable } = props
  return useContextMenu({
    moreLabel: t('common.more'),
    build: (target) => {
      const at = target.closest<HTMLElement>('[data-col], [data-open-row]')?.dataset
      const row = Number(at?.row ?? at?.openRow)
      const record = at && rows.rowAt(row)
      if (!record) return undefined
      const box = selection && boxOf(selection)
      if (box && box.bottom > box.top && row >= box.top && row <= box.bottom) {
        const count = box.bottom - box.top + 1
        return {
          label: t('data.rowsPicked', { count }),
          actions: editable
            ? [
                {
                  icon: 'trash',
                  label: t('data.deletePicked', { count }),
                  danger: true,
                  onClick: props.onRemovePicked,
                },
              ]
            : [],
        }
      }
      const col = at.col === undefined ? undefined : Number(at.col)
      const field = col === undefined ? undefined : fields[col]
      if (col !== undefined) props.onSelect(single(row, col))
      const text = field ? cellText(field, record.fields[field.id], nameOf, locale) : ''
      const copy: HoldAction = {
        icon: 'copy',
        label: t('data.copyCell'),
        onClick: () => void copyText(t, text, t('data.cellCopied')),
      }
      return {
        label: t('data.moreRow'),
        actions: props.actionsOf(record.id, text ? [copy] : []),
      }
    },
  })
}
