import { type Folded, filesOf, type GroupNode, type TableRows } from '@simple/chat-core'
import type { Sort, Table, ViewConfig } from '@simple/contracts'
import { isComputed, isFileType, isFixed } from '@simple/contracts/table-values'
import { Button, type HoldAction, Icon, toast } from '@simple/ui-web'
import { type KeyboardEvent, type PointerEvent, useEffect, useMemo, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { useStore } from 'zustand'
import { useLocale } from '../../../app/locale'
import { useColumns } from '../../../lib/use-media'
import { useOpenLoose } from '../../files/use-open-file'
import { isPicked } from '../cell-picker'
import { ADD, HEAD, layoutColumns, ROW } from './geometry'
import { GridFooter } from './grid-footer'
import { GridHeader, type HeaderActions } from './grid-header'
import { GridRow, type LeaveKey, type RowActions } from './grid-row'
import { GroupRow } from './group-row'
import { PinnedGroup, type PinnedHandle } from './pinned-group'
import { boxOf, moved, type Selection, single } from './selection'
import { useClipboard } from './use-clipboard'
import { useGridMenu } from './use-grid-menu'
import { keptIn, useLines } from './use-lines'
import { useWindow } from './use-window'

export interface GridProps {
  table: Table
  rows: TableRows
  config: ViewConfig
  editable: boolean
  openedId: string | undefined
  onOpen: (id: string) => void
  onAddRow: () => void
  /** Các cột đang gom nhóm, tầng ngoài đứng trước. */
  groups: readonly Sort[]
  /** Cột được cộng cho từng nhóm. */
  measures: readonly string[]
  folded: Folded
  onToggleGroup: (id: string) => void
  onAddIn: (node: GroupNode) => void
  actionsOf: (id: string, extra: HoldAction[]) => HoldAction[]
  header: HeaderActions
}

const cellAt = (target: EventTarget | null) => {
  const cell = (target as Element | null)?.closest<HTMLElement>('[data-col]')
  if (!cell) return undefined
  return { row: Number(cell.dataset.row), col: Number(cell.dataset.col) }
}

/** Lưới kiểu ARIA: chỉ vẽ phần đang nhìn thấy nên không dùng thẻ `table`, và giữ tiêu điểm chung. */
export function Grid(props: GridProps) {
  const { t } = useLocale()
  const { table, rows, config, editable, openedId, onOpen, groups } = props
  const state = useStore(rows.store)
  const count = state.count ?? 0
  const scroller = useRef<HTMLDivElement>(null)
  const layer = useRef<HTMLDivElement>(null)
  const compact = useColumns() === 1
  const columns = useMemo(
    () => layoutColumns(table.fields, config, compact),
    [table.fields, config, compact],
  )
  const { lines, total } = useLines(state, props.folded, groups.length > 0)
  const pinned = useRef<PinnedHandle>(null)
  // Thêm một hàng cho nút Thêm dòng.
  const { range, height, place, reveal, topLine } = useWindow(scroller, layer, total + 1, columns)
  const [selection, setSelection] = useState<Selection | null>(null)
  const [editing, setEditing] = useState<'open' | 'fresh' | null>(null)
  const openFile = useOpenLoose()
  const box = selection && boxOf(selection)

  useEffect(() => {
    if (lines) rows.showAll(lines.spans(range.from, range.to))
    else rows.show(range.from, Math.max(range.from, range.to))
  }, [rows, range, count, lines])

  // Dòng đang chọn vừa bị thu gọn, hoặc bị chen bởi chỗ thu gọn: bỏ chọn cho khỏi sửa nhầm.
  useEffect(() => {
    if (!lines) return
    setSelection((old) => {
      const next = old && keptIn(lines, old, old)
      const same = next?.anchor.row === old?.anchor.row && next?.focus.row === old?.focus.row
      return same ? old : null
    })
  }, [lines])

  // Số dòng giờ trỏ vào dòng khác, giữ vùng chọn cũ là dễ xóa nhầm.
  useEffect(() => {
    setSelection(null)
    setEditing(null)
    reveal(0, 0)
  }, [state.round])

  const select = (wanted: Selection) => {
    const next = keptIn(lines, selection, wanted)
    if (!next) return
    setSelection(next)
    setEditing(null)
    const line = lines ? lines.lineOf(next.focus.row) : next.focus.row
    // Tên nhóm ghim ở đầu khung không được che dòng đang chọn.
    if (lines && line > 0) reveal(line - 1, 0)
    reveal(line, next.focus.col)
  }
  const active = selection?.anchor
  const activeField = active && columns.fields[active.col]
  const activeRow = active && rows.rowAt(active.row)

  const startEditing = (mode: 'open' | 'fresh') => {
    if (!activeField || !activeRow) return
    if (isFileType(activeField.type) && !(editable && !activeField.locked)) {
      const files = filesOf(activeRow.fields[activeField.id])
      if (files[0]) return openFile(files[0].id, files)
    }
    if (!editable) return toast(t('data.readOnly'))
    if (isComputed(activeField.type)) return toast(t('data.computed'))
    if (activeField.locked) return toast(t('data.fieldLocked'))
    if (activeField.type === 'check') {
      const next = activeRow.fields[activeField.id] !== true
      return void rows.edit(activeRow, { [activeField.id]: next })
    }
    // Vẽ ngay để chữ đang gõ rơi thẳng vào ô nhập.
    flushSync(() => setEditing(mode))
  }

  const clear = async () => {
    if (!box || !editable) return
    const fields = columns.fields.slice(box.left, box.right + 1)
    const empty = Object.fromEntries(
      fields
        .filter((field) => !isFixed(field))
        .map(({ id, type }) => [id, type === 'check' ? false : null]),
    )
    if (box.top === box.bottom && activeRow) return void rows.edit(activeRow, empty)
    const old = await rows.read(box.top, box.bottom)
    const edits = old.map(({ id }) => ({ id, fields: empty }))
    await rows.paste(edits, [], old).catch(() => toast(t('error.unexpected')))
  }

  // Các dòng được nhớ lại giữa những lần vẽ, nên hàm truyền xuống phải giữ nguyên.
  const latest = useRef({ select, selection, columns, count })
  latest.current = { select, selection, columns, count }
  const actions = useMemo<RowActions>(
    () => ({
      save: (row, field, value) => void rows.edit(row, { [field.id]: value }),
      leave: (key: LeaveKey, shift) => {
        setEditing(null)
        if (key === 'blur') return
        scroller.current?.focus({ preventScroll: true })
        const now = latest.current
        if (key === 'Escape' || !now.selection) return
        const next = moved(
          single(now.selection.anchor.row, now.selection.anchor.col),
          {
            key: key === 'Enter' ? (shift ? 'ArrowUp' : 'ArrowDown') : 'Tab',
            shift: key === 'Tab' && shift,
            far: false,
          },
          { rows: now.count, cols: now.columns.fields.length },
        )
        if (next) now.select(next)
      },
    }),
    [rows],
  )

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.target !== scroller.current) return
    const far = event.ctrlKey || event.metaKey
    if (far && event.key.toLowerCase() === 'z' && !event.shiftKey) {
      event.preventDefault()
      return void rows.undo()
    }
    if (!selection || count === 0) return
    const next = moved(
      selection,
      { key: event.key, shift: event.shiftKey, far },
      { rows: count, cols: columns.fields.length },
    )
    if (next) {
      event.preventDefault()
      return select(next)
    }
    if (far || event.altKey) return
    if (event.key === ' ') {
      event.preventDefault()
      if (activeField?.type === 'check') startEditing('open')
      else if (activeRow) onOpen(activeRow.id)
    } else if (event.key === 'Enter' || event.key === 'F2') {
      event.preventDefault()
      startEditing('open')
    } else if (event.key === 'Escape') setSelection(null)
    else if (event.key === 'Delete' || event.key === 'Backspace') void clear()
    else if (event.key.length === 1 || event.key === 'Process') {
      if (activeField?.type === 'check') return
      if (activeField && isPicked(activeField)) event.preventDefault()
      startEditing('fresh')
    }
  }

  const onPointerDown = (event: PointerEvent<HTMLElement>) => {
    area.onPointerDown(event)
    if (event.button !== 0) return
    const target = event.target as Element
    if (target.closest('input')) return
    const cell = cellAt(target)
    if (!cell) return
    event.preventDefault()
    scroller.current?.focus({ preventScroll: true })
    if (event.shiftKey && selection) return select({ anchor: selection.anchor, focus: cell })
    const again = active?.row === cell.row && active.col === cell.col
    const field = columns.fields[cell.col]
    // Ô đánh dấu thì bấm một lần là đổi, ô chọn từ danh sách thì bấm lần hai là mở.
    if (again && field && (isPicked(field) || field.type === 'check')) return startEditing('open')
    select(single(cell.row, cell.col))
  }
  const onPointerMove = (event: PointerEvent<HTMLElement>) => {
    area.onPointerMove(event)
    if (event.buttons !== 1 || !selection || editing || event.pointerType === 'touch') return
    const cell = cellAt(event.target)
    if (!cell || (cell.row === selection.focus.row && cell.col === selection.focus.col)) return
    setSelection(keptIn(lines, selection, { anchor: selection.anchor, focus: cell }))
  }
  const { onCopy, onPaste } = useClipboard({
    rows,
    fields: columns.fields,
    selection,
    editable,
    lines,
    onPasted: (next) => setSelection(keptIn(lines, selection, next)),
  })

  const picked = box ? box.bottom - box.top + 1 : 0
  const removePicked = async () => {
    if (!box) return
    const ids = (await rows.read(box.top, box.bottom)).map(({ id }) => id)
    if (await rows.remove(ids)) {
      setSelection(null)
      toast(t('data.rowsDeleted', { count: ids.length }))
    }
  }
  const { area, menu } = useGridMenu({
    rows,
    fields: columns.fields,
    selection,
    editable,
    onSelect: select,
    onRemovePicked: () => void removePicked(),
    actionsOf: props.actionsOf,
  })
  const shown: number[] = []
  for (let line = range.from; line <= Math.min(range.to, total - 1); line += 1) shown.push(line)
  const groupFields = useMemo(
    () => groups.map(({ field }) => table.fields.find(({ id }) => id === field)),
    [groups, table.fields],
  )
  return (
    <div className="relative flex min-h-0 flex-1 flex-col">
      <div
        ref={scroller}
        role="grid"
        tabIndex={0}
        aria-label={table.name}
        aria-rowcount={total + 1}
        aria-colcount={columns.fields.length + 1}
        onScroll={() => {
          place()
          pinned.current?.at(topLine())
        }}
        onKeyDown={onKeyDown}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={area.onPointerUp}
        onPointerCancel={area.onPointerCancel}
        onContextMenu={area.onContextMenu}
        onDoubleClick={(event) => cellAt(event.target) && startEditing('open')}
        onClick={(event) => {
          const button = (event.target as Element).closest<HTMLElement>('[data-open-row]')
          // Ngón tay khó bấm trúng cột số, nên chạm vào tên của dòng cũng mở.
          const byTouch = (event.nativeEvent as globalThis.PointerEvent).pointerType === 'touch'
          const cell = byTouch ? cellAt(event.target) : undefined
          const row = button
            ? Number(button.dataset.openRow)
            : cell?.col === 0
              ? cell.row
              : undefined
          const record = row === undefined ? undefined : rows.rowAt(row)
          if (record) onOpen(record.id)
        }}
        onCopy={onCopy}
        onPaste={onPaste}
        className="min-h-0 flex-1 overflow-auto overscroll-contain border-t border-line outline-none select-none"
      >
        <GridHeader
          columns={columns}
          left={range.left}
          right={range.right}
          actions={props.header}
        />
        {lines && <PinnedGroup ref={pinned} lines={lines} fields={groupFields} />}
        <div
          className="relative overflow-clip"
          style={{
            height: height - HEAD,
            width: columns.number + columns.total + ADD,
            overflowX: 'visible',
          }}
        >
          <div ref={layer} className="absolute top-0 left-0">
            {shown.map((line) => {
              const top = (line - range.base) * ROW
              const item = lines ? lines.at(line) : { row: line }
              if (!item) return null
              if ('head' in item) {
                return (
                  <GroupRow
                    key={item.head.id}
                    node={item.head}
                    field={groupFields[item.head.level]}
                    top={top}
                    columns={columns}
                    left={range.left}
                    right={range.right}
                    measures={props.measures}
                    onToggle={props.onToggleGroup}
                    onAdd={editable && !compact ? props.onAddIn : undefined}
                  />
                )
              }
              const { row } = item
              const record = rows.rowAt(row)
              const inside = box && row >= box.top && row <= box.bottom
              return (
                <GridRow
                  key={row}
                  index={row}
                  top={top}
                  record={record}
                  columns={columns}
                  fields={table.fields}
                  left={range.left}
                  right={range.right}
                  active={active?.row === row ? active.col : -1}
                  from={inside ? box.left : -1}
                  to={inside ? box.right : -2}
                  editing={active?.row === row ? editing : null}
                  opened={Boolean(record && record.id === openedId)}
                  openLabel={t('data.openRow')}
                  actions={actions}
                />
              )
            })}
            {range.to >= total && state.count !== null && editable && (!lines || state.groups) && (
              <button
                type="button"
                onClick={props.onAddRow}
                className="absolute left-0 flex items-center gap-2 px-5 text-muted hover:text-ink"
                style={{ top: (total - range.base) * ROW, height: ROW }}
              >
                <Icon name="plus" size={18} />
                <span className="whitespace-nowrap">{t('data.addRow')}</span>
              </button>
            )}
          </div>
        </div>
        <GridFooter columns={columns} left={range.left} right={range.right} state={state} />
      </div>
      {menu}
      {picked > 1 && editable && (
        <div className="absolute inset-x-0 bottom-16 z-30 mx-auto flex w-fit animate-pop items-center gap-2 rounded-full border border-line bg-surface py-1 pr-1 pl-5 shadow-pop">
          <span className="font-semibold">{t('data.rowsPicked', { count: picked })}</span>
          <Button variant="quiet" className="text-danger" onClick={() => void removePicked()}>
            {t('data.deleteRows')}
          </Button>
        </div>
      )}
    </div>
  )
}
