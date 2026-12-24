import type { FileInfo } from '@simple/contracts'
import { useChat, useEngine } from '../../app/chat-provider'
import type { LocalFile } from '../../store/chat-store'
import { contentUrl } from './file-kind'
import { FileTiles } from './file-tiles'
import { useLocalUrl } from './use-local-url'
import { useOpenFile } from './use-open-file'

const IMAGE = 'size-full object-cover'

/** File trong tin đã gửi, bấm vào để xem. */
export function MessageFiles({ files, mine }: { files: FileInfo[]; mine: boolean }) {
  const open = useOpenFile()
  return (
    <FileTiles
      files={files}
      keyOf={(file) => file.id}
      mine={mine}
      onOpen={(file) => open(file.id)}
      image={(file) => (
        <img
          src={contentUrl(file.id, file.hasPreview ? '?preview=true' : '')}
          alt=""
          loading="lazy"
          decoding="async"
          className={IMAGE}
        />
      )}
    />
  )
}

/** File trong tin đang chờ gửi, đọc từ bản trên máy. */
export function PendingFiles({ files }: { files: LocalFile[] }) {
  return (
    <FileTiles
      files={files}
      keyOf={(file) => file.key}
      mine
      image={(file) => <LocalImage file={file} />}
      overlay={(file) => <UploadBar file={file} />}
    />
  )
}

export function LocalImage({ file }: { file: LocalFile }) {
  const url = useLocalUrl(useEngine(), file.key)
  return url && <img src={url} alt="" className={IMAGE} />
}

function UploadBar({ file }: { file: LocalFile }) {
  const part = useChat((state) => state.uploads[file.key]) ?? 0
  return (
    <span className="absolute inset-x-0 bottom-0 h-1 bg-line">
      <span
        className="block h-full origin-left bg-accent transition-transform"
        style={{ transform: `scaleX(${file.uploadedId ? 1 : part})` }}
      />
    </span>
  )
}
