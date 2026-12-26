import { lookOf } from '@simple/chat-core'
import type { FileInfo } from '@simple/contracts'
import { cx, FileIcon } from '@simple/ui-web'
import { FileThumb, isPicture } from './file-thumb'

/** Quá nhiều ảnh thì ô không chứa hết, vẽ thêm chỉ tốn máy. */
const MOST = 6

/** Các file trong một ô của lưới hoặc một dòng của thẻ, chỉ để nhìn. */
export function FileStrip({ files }: { files: readonly FileInfo[] }) {
  return (
    <span className="flex min-w-0 items-center gap-1.5">
      <span className="flex min-w-0 items-center gap-1.5 overflow-hidden">
        {files.slice(0, MOST).map((file) =>
          isPicture(file) ? (
            <FileThumb key={file.id} file={file} className="size-8 shrink-0 rounded-lg" />
          ) : (
            <span
              key={file.id}
              title={file.name}
              className={cx(
                'flex min-w-0 items-center gap-1.5 text-[14px]',
                files.length > 1 && 'shrink-0',
              )}
            >
              <FileIcon {...lookOf(file)} size={26} />
              {files.length === 1 && <span className="truncate">{file.name}</span>}
            </span>
          ),
        )}
      </span>
      {files.length > 1 && (
        <span className="shrink-0 text-[13px] text-muted tabular-nums">{files.length}</span>
      )}
    </span>
  )
}
