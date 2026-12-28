import type { Place } from '@simple/chat-core'
import { cx } from '@simple/ui-web'
import { type DragEvent, type ReactNode, useRef, useState } from 'react'
import { useLocale } from '../../app/locale'
import { useRoomWallpaper } from '../room/use-room-wallpaper'
import { usePane } from '../work/pane-context'
import { useDraftFiles } from './pick-files'

const hasFiles = (event: DragEvent) => event.dataTransfer.types.includes('Files')

/** Kéo file vào bất cứ đâu trong cuộc trò chuyện để đính kèm. */
export function DropZone({
  place,
  wallpaper,
  inside,
  children,
}: {
  place: Place
  /** Hình nền chọn riêng cho nơi này. */
  wallpaper: string | null
  /** Nằm trong một trang khác, không phải phần chính của trang. */
  inside?: boolean
  children: ReactNode
}) {
  const { t } = useLocale()
  const draft = useDraftFiles(place)
  // Kéo ngang qua phần tử con cũng phát sự kiện rời đi, nên phải đếm.
  const depth = useRef(0)
  const [over, setOver] = useState(false)
  const move = (step: number) => (event: DragEvent) => {
    if (!hasFiles(event)) return
    depth.current += step
    setOver(depth.current > 0)
  }
  const { wide } = usePane()
  const look = useRoomWallpaper(wallpaper)
  const Tag = inside ? 'section' : 'main'
  return (
    <Tag
      className={cx(
        'relative flex h-full min-w-0 flex-1 flex-col',
        wide ? 'bg-surface' : 'chat-wall',
      )}
      style={wide ? undefined : look}
      onDragEnter={move(1)}
      onDragLeave={move(-1)}
      onDragOver={(event) => hasFiles(event) && event.preventDefault()}
      onDrop={(event) => {
        if (!hasFiles(event)) return
        event.preventDefault()
        depth.current = 0
        setOver(false)
        void draft.add(event.dataTransfer.files)
      }}
    >
      {children}
      {over && (
        <div className="pointer-events-none absolute inset-3 z-20 grid place-items-center rounded-3xl border-2 border-dashed border-accent bg-surface/90 text-lg font-bold text-accent">
          {t('files.dropHere')}
        </div>
      )}
    </Tag>
  )
}
