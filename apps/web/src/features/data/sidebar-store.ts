import { useStore } from 'zustand'
import { createStore } from 'zustand/vanilla'

const KEY = 'simple.dataSidebar'

interface SidebarState {
  open: boolean
  /** Các bộ dữ liệu đang gập lại. */
  folded: string[]
}

function read(): SidebarState {
  try {
    const { open = true, folded = [] } = JSON.parse(localStorage.getItem(KEY) ?? '{}')
    return { open: open !== false, folded: Array.isArray(folded) ? folded : [] }
  } catch {
    return { open: true, folded: [] }
  }
}

/** Thanh bên mở hay gập, nhớ trên máy này. */
const store = createStore<SidebarState>(read)
store.subscribe((state) => localStorage.setItem(KEY, JSON.stringify(state)))

export const useSidebarOpen = () => useStore(store, ({ open }) => open)
export const setSidebarOpen = (open: boolean) => store.setState({ open })
export const useFolded = (id: string) => useStore(store, ({ folded }) => folded.includes(id))
export const toggleFolded = (id: string) =>
  store.setState(({ folded }) => ({
    folded: folded.includes(id) ? folded.filter((item) => item !== id) : [...folded, id],
  }))
