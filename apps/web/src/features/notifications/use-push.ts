import { toast } from '@simple/ui-web'
import { useState } from 'react'
import { useLocale } from '../../app/locale'
import { useMe } from '../../app/session'
import { ApiError, NetworkError } from '../../lib/api'
import { describeError } from '../../lib/describe-error'
import { disablePush, enablePush, pushState } from '../../lib/push'
import { useTask } from '../../lib/use-task'

export function usePush() {
  const { t } = useLocale()
  const { id } = useMe()
  const { busy, run } = useTask()
  const [state, setState] = useState(() => pushState(id))

  const attempt = (task: () => Promise<unknown>) =>
    run(async () => {
      try {
        await task()
      } catch (error) {
        const ours = error instanceof ApiError || error instanceof NetworkError
        toast(ours ? describeError(t, error) : t('push.error'))
      }
      setState(pushState(id))
    })
  return {
    state,
    busy,
    attempt,
    enable: () => attempt(() => enablePush(id)),
    disable: () => attempt(disablePush),
  }
}
