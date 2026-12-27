import '../app-page/app-page.css'
import type { GanttPage } from '@simple/chat-core'
import type { CellValue, TableRecord } from '@simple/contracts'
import { useState } from 'react'
import { useStore } from 'zustand'
import { createStore } from 'zustand/vanilla'
import { GanttChart, type GanttRows } from '../features/data/views/gantt/gantt-chart'
import { board, openBoard, post } from './board'

/** Các dòng app đã gửi sang. Sửa thì hiện ngay ở đây, rồi app ghi lên máy chủ và gửi lại. */
class AppRows implements GanttRows {
  readonly store = createStore<{ count: number | null; round: number; version: number }>(() => ({
    count: null,
    round: 0,
    version: 0,
  }))
  private readonly at = new Map<number, TableRecord>()
  private titles = new Map<string, string>()
  private asked = ''

  constructor() {
    const { gantt, slice } = board.getState()
    this.hear(gantt, slice)
    board.subscribe((now, old) => {
      if (now.gantt !== old.gantt || now.slice !== old.slice) this.hear(now.gantt, now.slice)
    })
  }

  private hear(gantt: GanttPage | undefined, slice: ReturnType<typeof board.getState>['slice']) {
    const { count = null, round = 0 } = gantt ?? {}
    if (round !== this.store.getState().round) this.asked = ''
    this.at.clear()
    this.titles = new Map(slice?.items.map(({ record, title }) => [record.id, title]))
    slice?.items.forEach(({ record }, index) => {
      this.at.set(slice.from + index, record)
    })
    this.store.setState(({ version }) => ({ count, round, version: version + 1 }))
  }

  show = (from: number, to: number) => {
    const asked = `${from},${to}`
    if (asked === this.asked) return
    this.asked = asked
    post({ type: 'show', from, to })
  }
  rowAt = (index: number) => this.at.get(index)
  titleOf = ({ id }: TableRecord) => this.titles.get(id) ?? ''
  find = (id: string) => [...this.at.values()].find((record) => record.id === id)
  edit = async (record: TableRecord, cells: Record<string, CellValue>) => {
    for (const [index, row] of this.at) {
      if (row.id === record.id) {
        this.at.set(index, { ...row, fields: { ...row.fields, ...cells } })
      }
    }
    this.store.setState(({ version }) => ({ version: version + 1 }))
    post({ type: 'edit', id: record.id, cells: cells as Record<string, string> })
  }
}

function GanttApp() {
  const { gantt, bottom = 0 } = useStore(board)
  const [rows] = useState(() => new AppRows())
  if (!gantt) return null
  const { by, head, editable, scale, opened } = gantt
  return (
    <GanttChart
      key={by.start.id + (by.end?.id ?? '')}
      rows={rows}
      by={by}
      head={head}
      titleOf={rows.titleOf}
      editable={editable}
      openedId={opened ?? undefined}
      scale={scale}
      bottom={bottom}
      onScale={(next) => post({ type: 'scale', scale: next })}
      onOpen={(id) => post({ type: 'open', id })}
      onAdd={(cells) => post({ type: 'add', cells })}
    />
  )
}

openBoard(<GanttApp />)
