import { dataApi, describeError } from '@simple/chat-core'
import type { BaseSharing } from '@simple/contracts'
import { toast } from '@simple/ui-web'
import { useCallback, useEffect, useState } from 'react'
import { useLocale } from '../../app/locale'

/** Bộ dữ liệu này đang chia sẻ cho ai. Mỗi lần đổi là lưu ngay, máy chủ trả về bản mới. */
export function useSharing(baseId: string) {
  const { t } = useLocale()
  const [sharing, setSharing] = useState<BaseSharing>()
  const [error, setError] = useState<unknown>()
  useEffect(() => {
    dataApi.baseAccess(baseId).then(setSharing, setError)
  }, [baseId])
  const save = useCallback(
    (task: Promise<BaseSharing>) =>
      void task.then(setSharing, (failure) => toast(describeError(t, failure))),
    [t],
  )
  return { sharing, error, save }
}
