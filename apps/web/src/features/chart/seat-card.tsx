import type { ChartIssue } from '@simple/chat-core'
import { cx, Icon } from '@simple/ui-web'
import type { NodeProps } from '@xyflow/react'
import { memo } from 'react'
import { useStore } from 'zustand'
import { useLocale } from '../../app/locale'
import { useChartEdit, useChartModel } from './chart-context'
import { HolderFace } from './holders'
import type { SeatNode } from './nodes'

export function useIssueText() {
  const { t } = useLocale()
  return ({ kind, duty = '', other = '' }: ChartIssue) => t(`chart.issue.${kind}`, { duty, other })
}

/** Một ghế trên nền. Bấm để mở chi tiết, kéo để đổi chỗ. */
export const SeatCard = memo(({ id, data, selected }: NodeProps<SeatNode>) => {
  const { t } = useLocale()
  const { seat, holder, seats, issue, editing } = data
  const { open } = useChartEdit()
  const opened = useStore(useChartModel().ui, (state) => state.opened === id)
  const issueText = useIssueText()
  return (
    <button
      type="button"
      data-grip
      data-seat={id}
      aria-pressed={opened}
      title={seat.duties.length > 0 ? seat.duties.join(' · ') : undefined}
      onClick={(event) => {
        // Giữ Shift hoặc Ctrl là đang chọn nhiều ghế để kéo cùng lúc.
        if (!event.shiftKey && !event.ctrlKey && !event.metaKey) open(opened ? null : id)
      }}
      className={cx(
        'chart-seat flex size-full items-center gap-2.5 rounded-xl border bg-surface px-2.5 text-left',
        opened || selected ? 'border-accent ring-1 ring-accent' : 'border-line',
        editing && 'cursor-grab',
      )}
    >
      <HolderFace holder={holder} />
      <span className="min-w-0 flex-1">
        <strong className="block truncate leading-snug font-semibold">{seat.title}</strong>
        <span className="flex min-w-0 items-center gap-1.5 text-sm leading-snug text-muted">
          <span className="truncate">{holder?.name ?? t('chart.empty')}</span>
          {seats > 1 && <span className="shrink-0">×{seats}</span>}
          {seat.lead && (
            <span className="shrink-0 rounded-md bg-secondary px-1.5 text-[13px] font-semibold text-accent">
              {t('chart.leadMark')}
            </span>
          )}
        </span>
      </span>
      {issue && (
        <span
          role="img"
          title={issueText(issue)}
          aria-label={issueText(issue)}
          className="text-danger"
        >
          <Icon name="alert" size={18} />
        </span>
      )}
    </button>
  )
})
