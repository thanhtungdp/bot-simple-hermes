import type { FileInfo } from '@simple/contracts'
import { Button, Icon } from '@simple/ui-web'
import { useState } from 'react'
import { useLocale } from '../../app/locale'
import { contentUrl } from './file-kind'

export function ImageView({ file, zoom }: { file: FileInfo; zoom: number }) {
  const [failed, setFailed] = useState(false)
  const preview = file.hasPreview ? `url("${contentUrl(file.id, '?preview=true')}")` : undefined
  if (failed) return <NoView file={file} reason="broken" />
  return (
    <div className="h-full overflow-auto">
      <div style={{ width: `${zoom * 100}%`, height: `${zoom * 100}%` }}>
        <img
          src={contentUrl(file.id)}
          alt={file.name}
          onError={() => setFailed(true)}
          // Ảnh thu nhỏ đã có sẵn trên máy, hiện tạm trong lúc tải ảnh gốc.
          style={{ backgroundImage: preview }}
          className="size-full bg-contain bg-center bg-no-repeat object-contain"
        />
      </div>
    </div>
  )
}

export function MediaView({ file, kind }: { file: FileInfo; kind: 'audio' | 'video' }) {
  const [failed, setFailed] = useState(false)
  if (failed) return <NoView file={file} reason="broken" />
  const Player = kind
  return (
    <div className="grid h-full place-items-center p-4">
      <Player
        controls
        src={contentUrl(file.id)}
        aria-label={file.name}
        onError={() => setFailed(true)}
        className={kind === 'video' ? 'max-h-full max-w-full' : 'w-full max-w-120'}
      />
    </div>
  )
}

export function NoView({
  file,
  reason,
}: {
  file: FileInfo
  reason: 'noViewer' | 'tooBig' | 'broken'
}) {
  const { t } = useLocale()
  return (
    <div className="flex h-full flex-col items-center justify-center gap-4 px-6 text-center">
      <span className="text-muted">
        <Icon name="file" size={56} />
      </span>
      <p className="max-w-90 text-muted">{t(`files.${reason}`)}</p>
      <Button
        icon="download"
        onClick={() => location.assign(contentUrl(file.id, '?download=true'))}
      >
        {t('common.download')}
      </Button>
    </div>
  )
}
