import { issuePlaces, issuesOf, tidyChart } from '@simple/chat-core'
import { Icon, IconButton } from '@simple/ui-web'
import { useStore } from 'zustand'
import { useLocale } from '../app/locale'
import {
  useChartEdit,
  useChartModel,
  useEditing,
  useSay,
  useShownChart,
} from '../features/chart/chart-context'
import { useChartView } from '../features/chart/use-view'
import { appState, post } from './bridge'

/** Số chỗ cần xử lý, đứng đầu hàng người chưa có ghế. Danh sách là tấm trượt của app. */
export function IssuesChip() {
  const { t } = useLocale()
  const chart = useShownChart()
  const { holderOf } = useChartModel()
  const { length } = issuePlaces(issuesOf(chart, (id) => holderOf(id)?.kind === 'bot'))
  if (length === 0) return null
  return (
    <button
      type="button"
      aria-label={`${t('chart.issues')} (${length})`}
      onClick={() => post({ type: 'issues' })}
      className="flex h-13 shrink-0 items-center gap-1 rounded-full pr-2 pl-3.5 font-semibold text-danger active:bg-hover"
    >
      <Icon name="alert" size={22} />
      {length}
    </button>
  )
}

/** Hoàn tác, xếp gọn và xem toàn bộ, ở góc dưới bên phải cho vừa ngón cái. */
export function BottomTools() {
  const { t } = useLocale()
  const say = useSay()
  const editing = useEditing()
  const { edit, undo } = useChartEdit()
  const { fit } = useChartView()
  const canUndo = useStore(appState, (state) => state.canUndo ?? false)
  const any = useShownChart().departments.length > 0
  const tidy = () => {
    edit(tidyChart)
    // Thẻ chỉ sang chỗ mới sau lần vẽ tới.
    requestAnimationFrame(() => requestAnimationFrame(() => fit()))
    say(t('chart.tidied'))
  }
  return (
    <div className="absolute right-3 bottom-(--chart-low) z-10 flex h-13.5 items-center rounded-full border border-line bg-surface px-1 [&_button]:text-ink">
      {editing && (
        <>
          <IconButton icon="undo" label={t('chart.undo')} disabled={!canUndo} onClick={undo} />
          <IconButton icon="tidy" label={t('chart.tidy')} disabled={!any} onClick={tidy} />
        </>
      )}
      <IconButton icon="expand" label={t('chart.fit')} onClick={() => fit()} />
    </div>
  )
}
