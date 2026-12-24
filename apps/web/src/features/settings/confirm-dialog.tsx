import { Button, Dialog } from '@simple/ui-web'
import { useLocale } from '../../app/locale'
import { describeError } from '../../lib/describe-error'
import { useTask } from '../../lib/use-task'
import { FormError } from '../auth/form-error'

/** Hỏi lại trước một việc ảnh hưởng tới mọi người. */
export function ConfirmDialog(props: {
  title: string
  body: string
  action: string
  danger?: boolean
  onConfirm: () => Promise<void>
  onClose: () => void
}) {
  const { t } = useLocale()
  const { busy, error, run } = useTask()
  return (
    <Dialog open title={props.title} onClose={props.onClose} closeLabel={t('common.close')}>
      <div className="flex flex-col gap-5">
        <p>{props.body}</p>
        <FormError message={error ? describeError(t, error) : undefined} />
        <div className="flex flex-wrap gap-2">
          <Button
            variant={props.danger ? 'danger' : 'primary'}
            loading={busy}
            onClick={() => run(props.onConfirm)}
          >
            {props.action}
          </Button>
          <Button variant="quiet" onClick={props.onClose}>
            {t('common.cancel')}
          </Button>
        </div>
      </div>
    </Dialog>
  )
}
