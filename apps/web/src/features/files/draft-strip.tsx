import { kindOf } from '@simple/chat-core'
import { IconButton } from '@simple/ui-web'
import { useLocale } from '../../app/locale'
import { FileSummary } from './file-tiles'
import { LocalImage } from './message-files'
import type { DraftFiles } from './pick-files'

/** Các file đã chọn, nằm ngay trên ô nhập. */
export function DraftStrip({ draft }: { draft: DraftFiles }) {
  const { t } = useLocale()
  if (draft.files.length === 0) return null
  return (
    <ul className="flex gap-2 overflow-x-auto px-1 pt-1 pb-2">
      {draft.files.map((file) => (
        <li
          key={file.key}
          className="relative flex h-16 shrink-0 items-center gap-2 overflow-hidden rounded-2xl border border-line bg-surface"
        >
          {kindOf(file) === 'image' ? (
            <div className="size-16">
              <LocalImage file={file} />
            </div>
          ) : (
            <div className="flex w-44 items-center gap-2 pl-3 text-sm">
              <FileSummary file={file} />
            </div>
          )}
          <IconButton
            icon="close"
            label={t('files.remove', { name: file.name })}
            onClick={() => draft.remove(file)}
          />
        </li>
      ))}
    </ul>
  )
}
