import type { LibraryTab } from '@simple/chat-core'
import type { Conversation } from '@simple/contracts'
import { IconButton } from '@simple/ui-web'
import { type ReactNode, useState } from 'react'
import { useLocale } from '../../app/locale'
import { BoardSection } from './board-section'
import { OptionSections } from './option-sections'
import { QuickActions } from './quick-actions'
import { SharedSections } from './shared-sections'
import { Storage } from './storage'

/** Khung chung của bảng thông tin bot, người và nhóm. Kho lưu trữ mở ngay trong bảng này. */
export function RoomPanel(props: {
  title: string
  conversation: Conversation
  face: ReactNode
  name: string
  detail?: string | undefined
  /** Trạng thái hoặc nút, nằm cuối hàng đầu. */
  aside?: ReactNode
  onClose: () => void
  /** Mở cài đặt của bot, cạnh nút ghim. */
  onSettings?: (() => void) | undefined
  /** Phần riêng của từng loại, nằm trên phần chung. */
  children?: ReactNode
  footer?: ReactNode
}) {
  const { t } = useLocale()
  const { conversation, detail } = props
  const [storage, setStorage] = useState<LibraryTab>()
  return (
    <aside
      aria-label={props.title}
      className="pane flex h-full w-full flex-col overflow-hidden border-line sm:border-l"
    >
      <header className="flex h-16 shrink-0 items-center gap-1 pr-2 pl-5">
        {storage && (
          <IconButton
            icon="back"
            label={t('common.back')}
            className="-ml-3"
            onClick={() => setStorage(undefined)}
          />
        )}
        <h2 className="flex-1 font-bold">{storage ? t('storage.title') : props.title}</h2>
        <IconButton icon="close" label={t('common.close')} onClick={props.onClose} />
      </header>
      {storage ? (
        <Storage conversation={conversation} tab={storage} />
      ) : (
        <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-6">
          <div className="flex items-center gap-3 px-1 pt-1 pb-4">
            {props.face}
            <div className="min-w-0 flex-1">
              <p className="line-clamp-2 text-lg leading-snug font-bold wrap-anywhere">
                {props.name}
              </p>
              {detail && <p className="line-clamp-2 text-sm text-muted">{detail}</p>}
            </div>
            {props.aside}
          </div>
          <QuickActions conversation={conversation} onSettings={props.onSettings} />
          {props.children}
          <BoardSection conversationId={conversation.id} />
          <SharedSections conversationId={conversation.id} onShowAll={setStorage} />
          <OptionSections conversation={conversation} />
          {props.footer}
        </div>
      )}
    </aside>
  )
}
