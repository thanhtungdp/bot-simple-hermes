import type { GroupLines, GroupNode } from '@simple/chat-core'
import type { Field } from '@simple/contracts'
import { formatNumber } from '@simple/contracts/table-values'
import { type Ref, useImperativeHandle, useMemo, useState } from 'react'
import { useLocale } from '../../../app/locale'
import { GroupLabel } from '../group-label'
import { HEAD } from './geometry'

export interface PinnedHandle {
  /** Hàng đang nằm trên cùng vừa đổi. Chỉ vẽ lại khi sang nhóm khác. */
  at: (line: number) => void
}

/** Cuộn sâu vào giữa một nhóm dài thì tên nhóm vẫn nằm ở đầu khung. */
export function PinnedGroup(props: {
  ref: Ref<PinnedHandle>
  lines: GroupLines
  fields: readonly (Field | undefined)[]
}) {
  const { locale } = useLocale()
  const { ref, lines, fields } = props
  const [line, setLine] = useState(0)
  const heads = useMemo(() => {
    const item = lines.at(line)
    return item && 'row' in item ? lines.headsAt(line) : []
  }, [lines, line])
  useImperativeHandle(
    ref,
    () => ({
      at: (next) =>
        setLine((old) => {
          const idOf = (at: number) => {
            const item = lines.at(at)
            return item && 'row' in item ? lines.headsAt(at).at(-1)?.id : undefined
          }
          return idOf(old) === idOf(next) ? old : next
        }),
    }),
    [lines],
  )
  if (heads.length === 0) return null
  const last = heads.at(-1) as GroupNode
  return (
    <div className="pointer-events-none sticky left-0 z-20 h-0 w-0" style={{ top: HEAD }}>
      <div className="flex h-8 w-max max-w-[min(70vw,560px)] items-center gap-1.5 rounded-br-xl border-r border-b border-line solid-row px-3 text-[13px] font-semibold">
        {heads.map((head, index) => (
          <span key={head.id} className="flex min-w-0 items-center gap-1.5">
            {index > 0 && <span className="text-muted">/</span>}
            {fields[head.level] && (
              <GroupLabel field={fields[head.level] as Field} value={head.key} />
            )}
          </span>
        ))}
        <span className="font-normal text-muted tabular-nums">
          {formatNumber(last.count, locale)}
        </span>
      </div>
    </div>
  )
}
