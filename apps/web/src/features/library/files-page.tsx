import { libraryMemory } from '@simple/chat-core'
import { useEngine } from '../../app/chat-provider'
import { useLocale } from '../../app/locale'
import { FileViewer } from '../files/file-viewer'
import { Library } from './library'

/** Mọi ảnh, file và link ở những nơi mình đang tham gia. */
export function FilesPage() {
  const { t } = useLocale()
  const engine = useEngine()
  return (
    <main className="pane flex h-full min-w-0 flex-1 flex-col">
      <h1 className="shrink-0 px-5 pt-4 pb-1 text-2xl font-bold">{t('nav.files')}</h1>
      <Library memory={libraryMemory(engine)} />
      <FileViewer />
    </main>
  )
}
