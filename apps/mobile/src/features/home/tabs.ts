import type { IconName } from '@simple/brand'
import { unreadOf } from '@simple/chat-core'
import type { ComponentType } from 'react'
import { useChat } from '../../state/chat'
import { FilesPane } from '../library/files-pane'
import { ListPane } from '../list/list-pane'
import { SettingsScreen } from '../settings/settings-screen'
import type { TabId } from './use-tab'

interface Tab {
  id: TabId
  label: 'nav.chat' | 'nav.files' | 'nav.settings'
  icon: IconName
  Pane: ComponentType
}

export const TABS: Tab[] = [
  { id: 'chat', label: 'nav.chat', icon: 'chat', Pane: ListPane },
  { id: 'files', label: 'nav.files', icon: 'folder', Pane: FilesPane },
  { id: 'settings', label: 'nav.settings', icon: 'settings', Pane: SettingsScreen },
]

const MOST = 99

/** Số cuộc trò chuyện có tin chưa đọc, không tính nơi đã tắt báo. */
export const useUnreadRooms = () => {
  const count = useChat(
    ({ conversations }) => conversations.filter((room) => !room.muted && unreadOf(room) > 0).length,
  )
  return count > MOST ? `${MOST}+` : count > 0 ? `${count}` : undefined
}
