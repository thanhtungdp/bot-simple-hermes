import { linkSearchOf, linkTargets, warmLinks } from '@simple/chat-core'
import type { Table } from '@simple/contracts'
import { useEffect, useMemo } from 'react'
import { useStore } from 'zustand'
import { useDataStore } from './use-data'

/** Tìm dòng ở bảng kia. Bảng lớn nên máy chủ tìm, cuộn tới đâu lấy tới đó. */
export function useLinkSearch(tableId: string | null) {
  const data = useDataStore()
  const links = useMemo(() => linkSearchOf(data, tableId ?? ''), [data, tableId])
  useEffect(() => {
    if (!tableId) return
    links.open()
    return () => links.close()
  }, [links, tableId])
  return { links, ...useStore(links.store) }
}

/** Lấy sẵn các dòng để chọn vào cột liên kết, sau khi bảng đã hiện xong. */
export function useWarmLinks(table: Table | undefined) {
  const data = useDataStore()
  const targets = table ? linkTargets(table) : ''
  useEffect(() => {
    if (!targets) return
    const timer = setTimeout(() => warmLinks(data, targets.split(',')), 700)
    return () => clearTimeout(timer)
  }, [data, targets])
}
