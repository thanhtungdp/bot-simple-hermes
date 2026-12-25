import { describeError, isFile, LIBRARY_TABS, type LibraryTab } from '@simple/chat-core'
import { Button, Spinner } from '@simple/ui-web'
import { useLocale } from '../../app/locale'
import { FileRow, ImageCell, LinkRow } from '../library/library-items'
import { useLibrary } from '../library/use-library'
import { Section } from './section'

const FEW = { image: 6, file: 3, link: 3 }

interface Props {
  conversationId: string
  onShowAll: (tab: LibraryTab) => void
}

function Few({ tab, conversationId, onShowAll }: Props & { tab: LibraryTab }) {
  const { t } = useLocale()
  const { items, error } = useLibrary({ tab, conversationId, limit: FEW[tab] })
  if (!items) return error ? <p className="text-danger">{describeError(t, error)}</p> : <Spinner />
  if (items.length === 0) {
    const { empty } = LIBRARY_TABS.find(({ id }) => id === tab) ?? LIBRARY_TABS[0]
    return <p className="text-sm text-muted">{t(empty)}</p>
  }
  const shown = items.slice(0, FEW[tab])
  const files = shown.filter(isFile)
  return (
    <>
      {tab === 'image' ? (
        <div className="grid grid-cols-3 gap-1.5">
          {files.map((item) => (
            <ImageCell key={item.file.id} item={item} among={files} />
          ))}
        </div>
      ) : (
        <div className="-mx-2">
          {shown.map((item) =>
            isFile(item) ? (
              <FileRow key={item.file.id} item={item} among={files} />
            ) : (
              <LinkRow key={`${item.messageId}${item.url}`} item={item} />
            ),
          )}
        </div>
      )}
      <Button variant="secondary" className="mt-2 w-full" onClick={() => onShowAll(tab)}>
        {t('storage.all')}
      </Button>
    </>
  )
}

/** Vài ảnh, file và link mới nhất. Bấm xem tất cả để mở kho lưu trữ. */
export function SharedSections(props: Props) {
  const { t } = useLocale()
  return (
    <>
      <Section title={t('room.images')} icon="image" startOpen>
        <Few tab="image" {...props} />
      </Section>
      <Section title={t('room.files')} icon="file" startOpen>
        <Few tab="file" {...props} />
      </Section>
      <Section title={t('room.links')} icon="link">
        <Few tab="link" {...props} />
      </Section>
    </>
  )
}
