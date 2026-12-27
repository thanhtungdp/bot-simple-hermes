import { issuesOf } from '@simple/chat-core'
import { IconButton, PopupButton } from '@simple/ui-web'
import { useLocale } from '../../app/locale'
import { useChartEdit, useShownChart } from './chart-context'
import { useHolderOf } from './holders'
import { useIssueText } from './seat-card'
import { useChartView } from './use-view'

/** Những chỗ của sơ đồ còn thiếu hoặc bị trùng. Bấm một dòng thì đưa tới đúng ghế. */
export function IssuesButton() {
  const { t } = useLocale()
  const chart = useShownChart()
  const holderOf = useHolderOf()
  const issueText = useIssueText()
  const { open } = useChartEdit()
  const { show, showDepartment } = useChartView()
  const issues = issuesOf(chart, (id) => holderOf(id)?.kind === 'bot')
  if (issues.length === 0) return null
  // Một ghế thiếu nhiều thứ vẫn là một chỗ phải sửa.
  const places = [...Map.groupBy(issues, (issue) => issue.seatId ?? issue.departmentId).values()]
  return (
    <span className="relative">
      <PopupButton
        label={t('chart.issues')}
        align="end"
        className="w-80"
        trigger={<IconButton icon="alert" label={`${t('chart.issues')} (${places.length})`} />}
      >
        {(close) =>
          places.map((found) => {
            const [issue] = found
            if (!issue) return null
            return (
              <button
                key={issue.seatId ?? issue.departmentId}
                type="button"
                onClick={() => {
                  close()
                  if (issue.seatId) {
                    open(issue.seatId)
                    show(issue.seatId, true)
                  } else if (issue.departmentId) {
                    open(null)
                    showDepartment(issue.departmentId)
                  }
                }}
                className="block w-full rounded-xl px-3 py-2 text-left hover:bg-hover"
              >
                <span className="block truncate font-semibold">{issue.title}</span>
                <span className="block text-sm text-muted">{found.map(issueText).join(' · ')}</span>
              </button>
            )
          })
        }
      </PopupButton>
      <span
        aria-hidden="true"
        className="pointer-events-none absolute top-0.5 right-0 min-w-4.5 rounded-full bg-danger px-1 text-center text-[11px] leading-4.5 font-bold text-on-signal"
      >
        {places.length}
      </span>
    </span>
  )
}
