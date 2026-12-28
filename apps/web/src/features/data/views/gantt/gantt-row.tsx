import type { GanttBar, GanttGrip } from '@simple/chat-core'
import type { TableRecord } from '@simple/contracts'
import { cx, Icon } from '@simple/ui-web'
import { type KeyboardEvent, memo, type PointerEvent } from 'react'
import { choiceStyle } from '../../choice-chip'
import { ROW } from '../../grid/geometry'

export interface RowHandlers {
  open: (id: string) => void
  begin: (
    event: PointerEvent<HTMLElement>,
    id: string,
    bar: GanttBar | undefined,
    grip: GanttGrip,
  ) => void
  nudge: (id: string, bar: GanttBar, grip: GanttGrip, by: number) => void
  goTo: (day: number) => void
}

const HANDLE =
  'absolute inset-y-0 w-2.5 cursor-ew-resize opacity-0 group-hover/bar:opacity-100 before:absolute before:inset-y-1.5 before:left-1/2 before:w-0.5 before:-translate-x-1/2 before:rounded-full before:bg-current [@media(hover:none)]:opacity-100'

/** Một việc: tên đứng yên bên trái, thanh nằm trên dòng thời gian. */
export const GanttRow = memo(function GanttRow(props: {
  top: number
  record: TableRecord | undefined
  title: string
  /** Câu đọc và hiện khi trỏ vào thanh. */
  words: string
  bar: GanttBar | undefined
  first: number
  perDay: number
  pane: number
  width: number
  color: string | undefined
  /** Thanh nằm hẳn về phía nào ngoài khung nhìn. */
  away: -1 | 0 | 1
  canMove: boolean
  canEnd: boolean
  active: boolean
  opened: boolean
  awayLabel: string
  on: RowHandlers
}) {
  const { record, title, bar, first, perDay, pane, on, canMove, canEnd, opened, active } = props
  const id = record?.id
  const left = bar && (bar.from - first) * perDay
  const width = bar && (bar.to - bar.from + 1) * perDay
  const onKeyDown = (event: KeyboardEvent) => {
    const way = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0
    if (!way || !id || !bar || !canMove) return
    event.preventDefault()
    event.stopPropagation()
    on.nudge(id, bar, event.shiftKey && canEnd ? 'to' : 'move', way)
  }
  return (
    <div
      className="group/row absolute left-0 flex border-b border-line"
      style={{ top: props.top, height: ROW, width: props.width }}
      data-record={id}
    >
      <div
        className={cx(
          'sticky left-0 z-10 flex h-full shrink-0 items-center border-r border-line',
          opened ? 'solid-hover' : 'bg-surface',
        )}
        style={{ width: pane }}
      >
        {record ? (
          <button
            type="button"
            onClick={() => id && on.open(id)}
            className="h-full min-w-0 flex-1 truncate px-3 text-left font-semibold group-hover/row:text-accent"
          >
            {title}
          </button>
        ) : (
          <span className="mx-3 h-3 w-2/3 rounded-full bg-secondary" />
        )}
        {bar && props.away !== 0 && (
          <button
            type="button"
            aria-label={props.awayLabel}
            title={props.awayLabel}
            onClick={() => on.goTo(bar.from)}
            className="grid h-full w-8 shrink-0 place-items-center text-muted hover:text-accent"
          >
            <Icon name={props.away < 0 ? 'back' : 'next'} size={16} />
          </button>
        )}
      </div>
      {id && !bar && canMove && (
        <div
          className="h-full flex-1 cursor-crosshair"
          onPointerDown={(event) => on.begin(event, id, undefined, 'to')}
        />
      )}
      {id && bar && left !== undefined && width !== undefined && (
        <div
          className="group/bar absolute inset-y-0 flex items-center"
          style={{ left: pane + left, width }}
        >
          {/* biome-ignore lint/a11y/useSemanticElements: bên trong còn hai tay nắm để kéo dài */}
          <div
            role="button"
            tabIndex={0}
            aria-label={props.words}
            title={props.words}
            onPointerDown={canMove ? (event) => on.begin(event, id, bar, 'move') : undefined}
            onClick={() => on.open(id)}
            onKeyDown={(event) => {
              if (event.key === 'Enter') on.open(id)
              onKeyDown(event)
            }}
            style={props.color ? choiceStyle(props.color) : undefined}
            className={cx(
              'relative h-7 w-full rounded-lg outline-offset-2 outline-accent select-none [-webkit-touch-callout:none]',
              !props.color && 'bg-accent text-on-accent',
              canMove ? 'cursor-grab' : 'cursor-pointer',
              active && 'cursor-grabbing shadow-pop',
            )}
          >
            {canMove && width >= 22 && (
              <span
                className={cx(HANDLE, 'left-0')}
                onPointerDown={(event) => {
                  event.stopPropagation()
                  on.begin(event, id, bar, 'from')
                }}
              />
            )}
            {canEnd && (
              <span
                className={cx(HANDLE, width >= 22 ? 'right-0' : '-right-2.5 text-muted')}
                onPointerDown={(event) => {
                  event.stopPropagation()
                  on.begin(event, id, bar, 'to')
                }}
              />
            )}
          </div>
          <span className="pointer-events-none absolute left-full ml-3 max-w-60 truncate text-[13px] text-muted">
            {active ? props.words : title}
          </span>
        </div>
      )}
    </div>
  )
})
