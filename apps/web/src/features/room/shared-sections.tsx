import { useLocale } from '../../app/locale'
import { Section } from './section'
import { FileList, ImageGrid, LinkList } from './shared-items'
import { Pages, useSharedFiles, useSharedLinks } from './shared-pages'

export type StorageTab = 'image' | 'file' | 'link'

const FEW_IMAGES = 6
const FEW = 3

interface Props {
  conversationId: string
  onShowAll: (tab: StorageTab) => void
}

function Images({ conversationId, onShowAll }: Props) {
  const { t } = useLocale()
  const source = useSharedFiles(conversationId, 'image', FEW_IMAGES)
  return (
    <Pages source={source} empty={t('room.noImages')} onShowAll={() => onShowAll('image')}>
      {(items) => <ImageGrid items={items} />}
    </Pages>
  )
}

function Files({ conversationId, onShowAll }: Props) {
  const { t } = useLocale()
  const source = useSharedFiles(conversationId, 'file', FEW)
  return (
    <Pages source={source} empty={t('room.noFiles')} onShowAll={() => onShowAll('file')}>
      {(items) => <FileList items={items} conversationId={conversationId} />}
    </Pages>
  )
}

function Links({ conversationId, onShowAll }: Props) {
  const { t } = useLocale()
  const source = useSharedLinks(conversationId, FEW)
  return (
    <Pages source={source} empty={t('room.noLinks')} onShowAll={() => onShowAll('link')}>
      {(items) => <LinkList items={items.slice(0, FEW)} conversationId={conversationId} />}
    </Pages>
  )
}

/** Vài ảnh, file và link mới nhất. Bấm xem tất cả để mở kho lưu trữ. */
export function SharedSections(props: Props) {
  const { t } = useLocale()
  return (
    <>
      <Section title={t('room.images')} icon="image" startOpen>
        <Images {...props} />
      </Section>
      <Section title={t('room.files')} icon="file" startOpen>
        <Files {...props} />
      </Section>
      <Section title={t('room.links')} icon="link">
        <Links {...props} />
      </Section>
    </>
  )
}
