import { type ChartChange, describeError } from '@simple/chat-core'
import { Button, Dialog, toast } from '@simple/ui-web'
import { useLocale } from '../../app/locale'
import { useTask } from '../../lib/use-task'
import { FormError } from '../auth/form-error'
import { useChartEdit, useChartModel } from './chart-context'
import { useHolderOf } from './holders'

function useChangeText() {
  const { t } = useLocale()
  const holderOf = useHolderOf()
  return (change: ChartChange) => {
    const { kind } = change
    if (kind === 'layout') return t('chart.change.layout')
    if (kind === 'holder') {
      const who = holderOf(change.holderId)?.name
      const { name } = change
      return who ? t('chart.change.holder', { who, name }) : t('chart.change.vacate', { name })
    }
    if (kind === 'moveSeat') {
      const outside = t('chart.outside')
      return t('chart.change.moveSeat', {
        name: change.name,
        from: change.from || outside,
        to: change.to || outside,
      })
    }
    return t(`chart.change.${kind}`, { name: '', from: '', to: '', ...change })
  }
}

/** Xem lại các thay đổi rồi cho cả công ty thấy. */
export function PublishDialog(props: { changes: ChartChange[]; onClose: () => void }) {
  const { changes, onClose } = props
  const { t } = useLocale()
  const { model } = useChartModel()
  const { edit, open } = useChartEdit()
  const { busy, error, run } = useTask()
  const textOf = useChangeText()
  const onlyLayout = changes.every(({ kind }) => kind === 'layout')
  return (
    <Dialog
      open
      title={
        onlyLayout ? t('chart.publishLayout') : t('chart.publishTitle', { count: changes.length })
      }
      onClose={onClose}
      closeLabel={t('common.close')}
    >
      <div className="flex flex-col gap-5">
        {!onlyLayout && (
          <ul className="flex max-h-[50dvh] list-disc flex-col gap-1.5 overflow-y-auto pl-5">
            {changes.map((change, index) => (
              <li key={index}>{textOf(change)}</li>
            ))}
          </ul>
        )}
        <FormError message={error ? describeError(t, error) : undefined} />
        <div className="flex flex-wrap gap-2">
          <Button
            loading={busy}
            onClick={() =>
              run(async () => {
                await model.publish()
                toast(t('chart.published'))
                onClose()
              })
            }
          >
            {t('chart.publish')}
          </Button>
          <Button
            variant="quiet"
            className="text-danger"
            onClick={() => {
              edit((draft) => model.store.getState().chart?.live ?? draft)
              open(null)
              toast(t('chart.discarded'))
              onClose()
            }}
          >
            {t('chart.discard')}
          </Button>
        </div>
      </div>
    </Dialog>
  )
}
