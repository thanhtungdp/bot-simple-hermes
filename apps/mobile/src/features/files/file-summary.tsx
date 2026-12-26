import { extensionOf } from '@simple/chat-core'
import { fileSize } from '@simple/i18n'
import { View } from 'react-native'
import { useLocale } from '../../state/locale'
import { FileIcon } from '../../ui/file-icon'
import { Txt } from '../../ui/text'
import { FileName } from './file-name'

export function FileSummary({
  file,
  note,
}: {
  file: { name: string; mime: string; size: number }
  /** Ai gửi, lúc nào. */
  note?: string
}) {
  const { locale } = useLocale()
  return (
    <>
      <FileIcon name={file.name} mime={file.mime} />
      <View style={{ flex: 1 }}>
        <FileName name={file.name} size={15} />
        <Txt size={12} tone="muted">
          {[extensionOf(file.name), fileSize(file.size, locale)].filter(Boolean).join(' · ')}
        </Txt>
        {note && (
          <Txt size={12} tone="muted" numberOfLines={1}>
            {note}
          </Txt>
        )}
      </View>
    </>
  )
}
