import { describeError } from '@simple/chat-core'
import { useLocale } from '../state/locale'
import { toast } from '../ui/toast'

/** Chạy một việc, có lỗi thì báo bằng lời người dùng hiểu. */
export function useAct() {
  const { t } = useLocale()
  return async (task: () => unknown) => {
    try {
      await task()
    } catch (error) {
      toast(describeError(t, error))
    }
  }
}
