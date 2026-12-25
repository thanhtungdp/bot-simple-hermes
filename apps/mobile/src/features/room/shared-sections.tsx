import { router } from 'expo-router'
import { useLocale } from '../../state/locale'
import { Section } from './section'
import { FileList, ImageGrid, LinkList, Pages } from './shared-items'
import { useSharedFiles, useSharedLinks } from './use-pages'

export type StorageTab = 'image' | 'file' | 'link'

const FEW_IMAGES = 6
const FEW = 3

type Room = { conversationId: string }

const showAll = (id: string, tab: StorageTab) => () =>
  router.push({ pathname: '/storage/[id]', params: { id, tab } })

function Images({ conversationId }: Room) {
  const { t } = useLocale()
  const source = useSharedFiles(conversationId, 'image', FEW_IMAGES)
  return (
    <Pages source={source} empty={t('room.noImages')} onShowAll={showAll(conversationId, 'image')}>
      {(items) => <ImageGrid items={items} conversationId={conversationId} />}
    </Pages>
  )
}

function Files({ conversationId }: Room) {
  const { t } = useLocale()
  const source = useSharedFiles(conversationId, 'file', FEW)
  return (
    <Pages source={source} empty={t('room.noFiles')} onShowAll={showAll(conversationId, 'file')}>
      {(items) => <FileList items={items} conversationId={conversationId} />}
    </Pages>
  )
}

function Links({ conversationId }: Room) {
  const { t } = useLocale()
  const source = useSharedLinks(conversationId, FEW)
  return (
    <Pages source={source} empty={t('room.noLinks')} onShowAll={showAll(conversationId, 'link')}>
      {(items) => <LinkList items={items.slice(0, FEW)} conversationId={conversationId} />}
    </Pages>
  )
}

/** Vài ảnh, file và link mới nhất. Bấm xem tất cả để mở kho lưu trữ. */
export function SharedSections(props: Room) {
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
