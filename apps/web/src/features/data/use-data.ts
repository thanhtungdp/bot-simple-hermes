import type { NameOf } from '@simple/chat-core'
import { type DataState, dataStoreOf } from '@simple/chat-core'
import { useCallback } from 'react'
import { useStore } from 'zustand'
import { useChat, useEngine } from '../../app/chat-provider'
import { useMe } from '../../app/session'

export const useDataStore = () => dataStoreOf(useEngine())
export const useData = <T>(select: (state: DataState) => T): T =>
  useStore(useDataStore().store, select)

/** Được tạo bộ dữ liệu, bảng và cột. Từng bộ còn xét thêm mức quyền riêng. */
export const useCanBuild = () => useMe().permissions.includes('data.build')

/** Tên của người hoặc bot trong cột Người. */
export function useNameOf(): NameOf {
  const people = useChat((state) => state.people)
  const agents = useChat((state) => state.agents)
  const me = useMe()
  return useCallback(
    (id) =>
      people[id]?.name ??
      agents.find((agent) => agent.id === id)?.name ??
      (me.id === id ? me.name : undefined),
    [people, agents, me],
  )
}
