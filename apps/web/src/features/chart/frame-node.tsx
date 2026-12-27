import { addSeat } from '@simple/chat-core'
import { MAX_SEATS } from '@simple/contracts'
import { cx, Icon, IconButton } from '@simple/ui-web'
import type { NodeProps } from '@xyflow/react'
import { type CSSProperties, memo } from 'react'
import { useLocale } from '../../app/locale'
import { useChartEdit } from './chart-context'
import { FrameMenu } from './frame-menu'
import { boxKey, colorOf, type FrameNode } from './nodes'

/** Khung của một bộ phận hoặc một tổ. Kéo bằng thanh tên. */
export const FrameCard = memo(({ data }: NodeProps<FrameNode>) => {
  const { t } = useLocale()
  const { department, team, count, editing } = data
  const { edit, open } = useChartEdit()
  const { name } = team ?? department
  const box = { departmentId: department.id, teamId: team?.id ?? null }
  const add = () => {
    let added: string | null = null
    edit((chart) => {
      const next = addSeat(chart, box, { title: t('chart.newSeat') })
      added = next.id
      return next.chart
    })
    if (added) open(added)
  }
  return (
    <section
      aria-label={name}
      data-box={boxKey(box.departmentId, box.teamId)}
      style={{ '--frame': colorOf(department) } as CSSProperties}
      className={cx('chart-frame', team && 'chart-team')}
    >
      <header
        data-grip
        className={cx(
          'pointer-events-auto flex items-center gap-1.5 pr-1.5 pl-2.5',
          team ? 'h-10' : 'h-12',
          editing && 'cursor-grab',
        )}
      >
        {!team && (
          <span className="chart-badge grid size-7 shrink-0 place-items-center rounded-lg text-on-signal">
            <Icon name={department.top ? 'users' : 'building'} size={16} />
          </span>
        )}
        <h2
          title={name}
          className={cx('min-w-0 flex-1 truncate font-semibold', team ? 'text-sm' : 'text-base')}
        >
          {name}
          {!team && <span className="ml-1 text-sm font-normal text-muted">{count}</span>}
        </h2>
        {editing && (
          <span className="nodrag flex">
            <IconButton
              icon="plus"
              label={t('chart.addSeatTo', { name })}
              onClick={add}
              disabled={count >= MAX_SEATS}
              className="h-10 w-8"
            />
            <FrameMenu department={department} team={team} />
          </span>
        )}
      </header>
    </section>
  )
})
