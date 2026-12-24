import { fileSize } from '@simple/i18n'
import { cx, Icon } from '@simple/ui-web'
import type { ReactNode } from 'react'
import { useLocale } from '../../app/locale'
import { clock } from '../voice/time'
import { extensionOf, kindOf } from './file-kind'

const MAX_WIDTH = 320
const MAX_HEIGHT = 360

export interface TileFile {
  name: string
  mime: string
  size: number
  width: number | null
  height: number | null
  duration?: number | null
}

/** Chừa đúng chỗ theo kích thước ảnh, để danh sách không nhảy khi ảnh tải xong. */
function boxOf({ width, height }: TileFile) {
  if (!width || !height) return { width: MAX_WIDTH, aspectRatio: '4 / 3' }
  const shown = Math.max(96, Math.min(MAX_WIDTH, width, (MAX_HEIGHT * width) / height))
  return { width: shown, aspectRatio: `${width} / ${height}` }
}

/** Ảnh xếp thành lưới, các file khác xếp thành từng dòng bên dưới. */
export function FileTiles<T extends TileFile>(props: {
  files: T[]
  keyOf: (file: T) => string
  /** Ảnh không đọc được thì trả về `null` để hiện như file thường. */
  image: (file: T) => ReactNode
  mine: boolean
  onOpen?: (file: T) => void
  overlay?: (file: T) => ReactNode
}) {
  const { files, keyOf, image, mine, onOpen, overlay } = props
  const { t } = useLocale()
  const images = files.filter((file) => kindOf(file) === 'image')
  const others = files.filter((file) => kindOf(file) !== 'image')
  const single = images.length === 1
  return (
    <div className="flex max-w-full flex-col gap-1.5 not-last:mb-2">
      {images.length > 0 && (
        <div className={single ? 'flex' : 'grid w-80 max-w-full grid-cols-2 gap-1'}>
          {images.map((file) => (
            <button
              key={keyOf(file)}
              type="button"
              disabled={!onOpen}
              onClick={() => onOpen?.(file)}
              aria-label={t('files.open', { name: file.name })}
              style={single ? boxOf(file) : undefined}
              className={cx(
                'relative max-w-full overflow-hidden rounded-xl bg-secondary',
                !single && 'aspect-square',
              )}
            >
              {image(file)}
              {overlay?.(file)}
            </button>
          ))}
        </div>
      )}
      {others.map((file) => (
        <button
          key={keyOf(file)}
          type="button"
          disabled={!onOpen}
          onClick={() => onOpen?.(file)}
          aria-label={t('files.open', { name: file.name })}
          className={cx(
            'relative flex min-h-14 w-80 max-w-full items-center gap-3 overflow-hidden rounded-xl px-3 py-2 text-left text-ink',
            mine ? 'bg-file-me' : 'bg-file-them',
          )}
        >
          <FileSummary file={file} />
          {overlay?.(file)}
        </button>
      ))}
    </div>
  )
}

export function FileSummary({ file }: { file: TileFile }) {
  const { t, locale } = useLocale()
  const extension = extensionOf(file.name)
  return (
    <>
      <span className="text-accent">
        <Icon name={file.duration ? 'mic' : 'file'} size={26} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate font-semibold">
          {file.duration ? t('voice.title') : file.name}
        </span>
        <span className="block text-[12px] opacity-75">
          {[file.duration ? clock(file.duration) : extension, fileSize(file.size, locale)]
            .filter(Boolean)
            .join(' · ')}
        </span>
      </span>
    </>
  )
}
