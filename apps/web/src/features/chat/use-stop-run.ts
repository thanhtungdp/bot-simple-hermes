import { api, describeError } from '@simple/chat-core'
import type { Run } from '@simple/contracts'
import { toast } from '@simple/ui-web'
import { useEngine } from '../../app/chat-provider'
import { useLocale } from '../../app/locale'

/** Dừng một lượt của bot rồi cập nhật ngay, không chờ máy chủ báo lại. */
export function useStopRun() {
  const { t } = useLocale()
  const engine = useEngine()
  return async (run: Run) => {
    try {
      engine.receiveRun(await api.stopRun(run.id))
    } catch (error) {
      toast(describeError(t, error))
    }
  }
}
