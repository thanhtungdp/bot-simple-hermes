import { contentUrl, kindOf } from '@simple/chat-core'
import type { FileInfo } from '@simple/contracts'
import { cx } from '@simple/ui-web'

/** Hiện được bằng thẻ `img`: trình duyệt đọc được hoặc máy chủ đã làm ảnh thu nhỏ. */
export const isPicture = (file: FileInfo) => file.hasPreview || kindOf(file) === 'image'

export function FileThumb({ file, className }: { file: FileInfo; className: string }) {
  return (
    <img
      src={contentUrl(file.id, file.hasPreview ? '?preview=true' : '')}
      alt={file.name}
      loading="lazy"
      decoding="async"
      draggable={false}
      className={cx('bg-secondary object-cover', className)}
    />
  )
}
