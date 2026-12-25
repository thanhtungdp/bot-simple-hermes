import { api, NetworkError } from '@simple/chat-core'
import type { Backup, System } from '@simple/contracts'
import { useCallback, useEffect, useState } from 'react'

const BUSY_MS = 2_000

export const isTaskRunning = ({ task }: System) =>
  task?.state === 'waiting' || task?.state === 'running'

/** Tình trạng máy chủ. Trong lúc bảo trì thì hỏi lại đều đặn, kể cả khi máy chủ đang tạm nghỉ. */
export function useSystem() {
  const [system, setSystem] = useState<System>()
  const [backups, setBackups] = useState<Backup[]>()
  const [error, setError] = useState<unknown>()
  /** Đã nhờ cập nhật nhưng máy chủ chưa báo bắt đầu. */
  const [updateAsked, setUpdateAsked] = useState<string>()

  const load = useCallback(async () => {
    try {
      const [next, list] = await Promise.all([api.system(), api.backups()])
      setSystem(next)
      setBackups(list.items)
      setError(undefined)
    } catch (failure) {
      setError(failure)
    }
  }, [])
  useEffect(() => void load(), [load])

  const waitingUpdate = updateAsked !== undefined && (system?.update?.at ?? '') < updateAsked
  const updating = waitingUpdate || system?.update?.state === 'running'
  const busy = updating || (system !== undefined && isTaskRunning(system))
  useEffect(() => {
    if (!busy) return
    const timer = setInterval(load, BUSY_MS)
    return () => clearInterval(timer)
  }, [busy, load])

  return {
    system,
    backups,
    // Máy chủ tạm nghỉ lúc bảo trì là chuyện bình thường, không phải lỗi.
    error: busy && error instanceof NetworkError ? undefined : error,
    load,
    busy,
    updating,
    waitingUpdate,
    askUpdate: async () => {
      const at = new Date().toISOString()
      await api.startUpdate()
      setUpdateAsked(at)
    },
  }
}

export type SystemState = ReturnType<typeof useSystem>
