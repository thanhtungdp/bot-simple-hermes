import { contentUrl, lookOf } from '@simple/chat-core'
import type { FileInfo } from '@simple/contracts'
import { Button, FileIcon } from '@simple/ui-web'
import { useState } from 'react'
import { useLocale } from '../../app/locale'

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
      <FileIcon {...lookOf(file)} size={84} />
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
