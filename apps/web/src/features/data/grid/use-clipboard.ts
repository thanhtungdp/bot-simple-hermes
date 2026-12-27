import {
  cellText,
  describeError,
  filesOf,
  type GroupLines,
  parseClipboard,
  type TableRows,
  toClipboard,
} from '@simple/chat-core'
import type { CellInput, Field, TableRecord } from '@simple/contracts'
import { isFileType, isFixed, maxFilesOf, shortMapLink } from '@simple/contracts/table-values'
import { toast } from '@simple/ui-web'
import type { ClipboardEvent } from 'react'
import { useLocale } from '../../../app/locale'
import { useUploadFiles } from '../files/use-cell-files'
import { readLocation } from '../place-picker'
import { useNameOf } from '../use-data'
import { boxOf, type Selection } from './selection'

/** Chép dán nhiều hơn mức này thì nên nhập bằng file. */
const MAX_ROWS = 5_000
const MAX_LINKS_OPENED = 100

/** Link Google Maps rút gọn phải mở ra mới biết tọa độ. Không mở được thì để máy chủ báo ô đó sai. */
async function openLinks(grid: string[][], columns: readonly Field[]) {
  const cells = grid.flatMap((row) =>
    row.flatMap((cell, col) =>
      columns[grid.length === 1 && row.length === 1 ? 0 : col]?.type === 'location' &&
      shortMapLink(cell)
        ? [{ row, col, cell }]
        : [],
    ),
  )
  for (const { row, col, cell } of cells.slice(0, MAX_LINKS_OPENED)) {
    row[col] = (await readLocation(cell).catch(() => null)) ?? cell
  }
}

/** Chép và dán qua lại với Excel, Google Sheets. */
export function useClipboard(props: {
  rows: TableRows
  fields: readonly Field[]
  selection: Selection | null
  editable: boolean
  /** Đang gom nhóm thì dán xuống các dòng đang hiện, không đè lên dòng trong nhóm thu gọn. */
  lines: GroupLines | undefined
  onPasted: (selection: Selection) => void
}) {
  const { t, locale } = useLocale()
  const nameOf = useNameOf()
  const upload = useUploadFiles()
  const { rows, fields, selection, editable, lines } = props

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
    await openLinks(grid, columns)
    const cellsAt = (row: number) =>
      Object.fromEntries(
        // Cột file và cột không sửa được không nhận chữ dán vào.
        columns.flatMap((field, col): [string, CellInput][] =>
          isFileType(field.type) || isFixed(field)
            ? []
            : [[field.id, (fill ? grid[0]?.[0] : grid[row]?.[col])?.trim() || null]],
        ),
      )
    const count = rows.store.getState().count ?? 0
    const spans: [number, number][] = lines?.shownFrom(top, height) ?? [
      [top, Math.min(top + height, count) - 1],
    ]
    const old: TableRecord[] = []
    for (const [from, to] of spans) old.push(...(await rows.read(from, to)))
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

  /** Dán ảnh chụp màn hình hoặc file đã chép vào ô đang chọn. */
  const pasteFiles = async (field: Field, row: TableRecord, picked: File[]) => {
    const old = field.type === 'image' ? [] : filesOf(row.fields[field.id])
    const added = await upload(field, picked, { room: maxFilesOf(field.type) - old.length })
    if (added.length > 0) await rows.edit(row, { [field.id]: [...old, ...added] })
  }

  const onPaste = (event: ClipboardEvent) => {
    const field = selection && fields[selection.anchor.col]
    const row = selection && rows.rowAt(selection.anchor.row)
    const picked = [...event.clipboardData.files]
    if (field && row && picked.length > 0 && isFileType(field.type)) {
      event.preventDefault()
      if (!editable) return toast(t('data.readOnly'))
      return void pasteFiles(field, row, picked)
    }
    const text = event.clipboardData.getData('text/plain')
    if (!selection || !text) return
    event.preventDefault()
    if (!editable) return toast(t('data.readOnly'))
    paste(text).catch((error) => toast(describeError(t, error)))
  }
  return { onCopy, onPaste }
}
