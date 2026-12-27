import type { IconName } from '@simple/brand'
import { unreadOf } from '@simple/chat-core'
import { type ComponentType, useMemo } from 'react'
import { useChat } from '../../state/chat'
import { useMe } from '../../state/session'
import { ChartPane } from '../chart/chart-pane'
import { DataPane } from '../data/data-pane'
import { FilesPane } from '../library/files-pane'
import { ListPane } from '../list/list-pane'
import { SettingsScreen } from '../settings/settings-screen'
import type { TabId } from './use-tab'

export interface Tab {
  id: TabId
  label: 'nav.chat' | 'nav.data' | 'nav.files' | 'nav.chart' | 'nav.settings'
  icon: IconName
  Pane: ComponentType
}

const TABS: Tab[] = [
  { id: 'chat', label: 'nav.chat', icon: 'chat', Pane: ListPane },
  { id: 'files', label: 'nav.files', icon: 'folder', Pane: FilesPane },
  { id: 'data', label: 'nav.data', icon: 'table', Pane: DataPane },
  { id: 'chart', label: 'nav.chart', icon: 'orgChart', Pane: ChartPane },
  { id: 'settings', label: 'nav.settings', icon: 'settings', Pane: SettingsScreen },
]

/** Không có quyền đọc dữ liệu thì không hiện mục đó, giống trên web. */
export function useTabs() {
  const reads = useMe().permissions.includes('data.read')
  return useMemo(() => TABS.filter(({ id }) => reads || id !== 'data'), [reads])
}

const MOST = 99

/** Số cuộc trò chuyện có tin chưa đọc, không tính nơi đã tắt báo. */
export const useUnreadRooms = () => {
  const count = useChat(
    ({ conversations }) => conversations.filter((room) => !room.muted && unreadOf(room) > 0).length,
  )
  return count > MOST ? `${MOST}+` : count > 0 ? `${count}` : undefined
}
