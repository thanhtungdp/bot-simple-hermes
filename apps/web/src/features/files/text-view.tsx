import { contentUrl } from '@simple/chat-core'
import type { FileInfo } from '@simple/contracts'
import { useLocale } from '../../app/locale'
import BotMarkdown from '../chat/markdown'
import { Loading } from './file-viewer'
import { useLoaded } from './use-loaded'

const MAX_BYTES = 1024 * 1024

async function readStart(file: FileInfo, signal: AbortSignal): Promise<string> {
  const headers = file.size > MAX_BYTES ? { range: `bytes=0-${MAX_BYTES - 1}` } : undefined
  const response = await fetch(contentUrl(file.id), { headers, signal })
  if (!response.ok) throw new Error(`HTTP ${response.status}`)
  // Cắt giữa chừng có thể làm hỏng chữ cuối cùng.
  return new TextDecoder().decode(await response.arrayBuffer()).replace(/\uFFFD+$/, '')
}

export default function TextView({ file, kind }: { file: FileInfo; kind: 'text' | 'markdown' }) {
  const { t } = useLocale()
  const text = useLoaded(file.id, (signal) => readStart(file, signal))
  if (text === undefined) return <Loading />
  return (
    <div className="h-full overflow-auto p-4">
      <div className="mx-auto max-w-205 rounded-2xl bg-surface p-5 wrap-anywhere">
        {kind === 'markdown' ? (
          <BotMarkdown text={text} />
        ) : (
          <pre className="font-mono text-[13px] whitespace-pre-wrap">{text}</pre>
        )}
        {file.size > MAX_BYTES && <p className="mt-4 text-sm text-muted">{t('files.cut')}</p>}
      </div>
    </div>
  )
}
