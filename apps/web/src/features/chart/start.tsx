import { sampleChart } from '@simple/chat-core'
import { Button, Icon } from '@simple/ui-web'
import { useLocale } from '../../app/locale'
import { useMe } from '../../app/session'
import { useChartEdit, useChartModel } from './chart-context'

/** Khi chưa có gì trên sơ đồ. */
export function Start({ onEmpty }: { onEmpty: () => void }) {
  const { t } = useLocale()
  const { id } = useMe()
  const { ui, canEdit } = useChartModel()
  const { edit } = useChartEdit()
  const editDraft = () => ui.setState({ editing: true })
  return (
    <div className="grid h-full place-items-center p-6 text-center">
      <div className="flex max-w-sm flex-col items-center gap-4">
        <span className="text-accent">
          <Icon name="orgChart" size={48} />
        </span>
        <p className="text-lg font-semibold">{t(canEdit ? 'chart.start' : 'chart.none')}</p>
        {canEdit && (
          <div className="flex flex-wrap justify-center gap-2">
            <Button
              onClick={() => {
                editDraft()
                edit(() => sampleChart(t, id))
              }}
            >
              {t('chart.startSample')}
            </Button>
            <Button
              variant="secondary"
              onClick={() => {
                editDraft()
                onEmpty()
              }}
            >
              {t('chart.startEmpty')}
            </Button>
          </div>
        )}
      </div>
    </div>
  )
}
