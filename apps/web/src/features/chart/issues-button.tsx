import { issuePlaces, issuesOf, issueText } from '@simple/chat-core'
import { IconButton, PopupButton } from '@simple/ui-web'
import { useLocale } from '../../app/locale'
import { useChartEdit, useChartModel, useShownChart } from './chart-context'
import { useChartView } from './use-view'

/** Những chỗ của sơ đồ còn thiếu hoặc bị trùng. Bấm một dòng thì đưa tới đúng ghế. */
export function IssuesButton() {
  const { t } = useLocale()
  const chart = useShownChart()
  const { holderOf } = useChartModel()
  const { open } = useChartEdit()
  const { show, showDepartment } = useChartView()
  const issues = issuesOf(chart, (id) => holderOf(id)?.kind === 'bot')
  if (issues.length === 0) return null
  const places = issuePlaces(issues)
  return (
    <span className="relative">
      <PopupButton
        label={t('chart.issues')}
        align="end"
        className="w-80"
        trigger={<IconButton icon="alert" label={`${t('chart.issues')} (${places.length})`} />}
      >
        {(close) =>
          places.map(({ key, issue, all }) => {
            return (
              <button
                key={key}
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
                <span className="block text-sm text-muted">
                  {all.map((one) => issueText(t, one)).join(' · ')}
                </span>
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
