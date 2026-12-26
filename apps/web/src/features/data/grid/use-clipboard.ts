import {
  cellText,
  describeError,
  parseClipboard,
  type TableRows,
  toClipboard,
} from '@simple/chat-core'
import type { CellInput, Field, TableRecord } from '@simple/contracts'
import { toast } from '@simple/ui-web'
import type { ClipboardEvent } from 'react'
import { useLocale } from '../../../app/locale'
import { useNameOf } from '../use-data'
import { boxOf, type Selection } from './selection'

/** Chép dán nhiều hơn mức này thì nên nhập bằng file. */
const MAX_ROWS = 5_000

/** Chép và dán qua lại với Excel, Google Sheets. */
export function useClipboard(props: {
  rows: TableRows
  fields: readonly Field[]
  selection: Selection | null
  editable: boolean
  onPasted: (selection: Selection) => void
}) {
  const { t, locale } = useLocale()
  const nameOf = useNameOf()
  const { rows, fields, selection, editable } = props

  const onCopy = (event: ClipboardEvent) => {
    if (!selection) return
    event.preventDefault()
    const { top, bottom, left, right } = boxOf(selection)
    const last = Math.min(bottom, top + MAX_ROWS - 1)
    const columns = fields.slice(left, right + 1)
    const textOf = (records: readonly TableRecord[]) =>
      toClipboard(
        records.map((row) =>
          columns.map((field) => cellText(field, row.fields[field.id], nameOf, locale)),
        ),
      )
    const known: TableRecord[] = []
    for (let row = top; row <= last; row += 1) {
      const record = rows.rowAt(row)
      if (record) known.push(record)
    }
    const count = last - top + 1
    if (known.length === count) {
      event.clipboardData.setData('text/plain', textOf(known))
      return
    }
    rows
      .read(top, last)
      .then((records) => navigator.clipboard.writeText(textOf(records)))
      .then(
        () => toast(t('data.copied', { count })),
        (error) => toast(describeError(t, error)),
      )
  }

  const paste = async (text: string) => {
    if (!selection) return
    const grid = parseClipboard(text)
    const { top, left, bottom, right } = boxOf(selection)
    if (grid.length > MAX_ROWS) return toast(t('data.pasteTooMany', { count: MAX_ROWS }))
    // Chép một ô rồi dán vào cả vùng thì điền hết vùng.
    const fill = grid.length === 1 && grid[0]?.length === 1
    const height = fill ? Math.min(bottom - top + 1, MAX_ROWS) : grid.length
    const width = fill ? right - left + 1 : Math.max(...grid.map((row) => row.length))
    const columns = fields.slice(left, left + width)
    const cellsAt = (row: number) =>
      Object.fromEntries(
        columns.map((field, col): [string, CellInput] => [
          field.id,
          (fill ? grid[0]?.[0] : grid[row]?.[col])?.trim() || null,
        ]),
      )
    const count = rows.store.getState().count ?? 0
    const old = await rows.read(top, Math.min(top + height, count) - 1)
    const edits = old.map((record, row) => ({ id: record.id, fields: cellsAt(row) }))
    const added = []
    for (let row = old.length; row < height; row += 1) added.push(cellsAt(row))
    const done = await rows.paste(edits, added, old)
    toast(t('data.pasted', { count: done }))
    props.onPasted({
      anchor: { row: top, col: left },
      focus: { row: top + height - 1, col: left + columns.length - 1 },
    })
  }

  const onPaste = (event: ClipboardEvent) => {
    const text = event.clipboardData.getData('text/plain')
    if (!selection || !text) return
    event.preventDefault()
    if (!editable) return toast(t('data.readOnly'))
    paste(text).catch((error) => toast(describeError(t, error)))
  }
  return { onCopy, onPaste }
}
