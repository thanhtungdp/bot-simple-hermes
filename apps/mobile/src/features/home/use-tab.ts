import { create } from 'zustand'

export type TabId = 'chat' | 'data' | 'files' | 'chart' | 'settings'

/** Mục đang mở ở thanh dưới. Gập hay mở máy vẫn giữ nguyên. */
export const useTab = create<{ tab: TabId }>(() => ({ tab: 'chat' }))
export const showTab = (tab: TabId) => useTab.setState({ tab })
