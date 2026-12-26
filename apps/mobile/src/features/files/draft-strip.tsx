import { kindOf } from '@simple/chat-core'
import { ScrollView, View } from 'react-native'
import { useLocale } from '../../state/locale'
import { makeStyles } from '../../state/theme'
import { IconButton } from '../../ui/button'
import { SideScroll } from '../swipe-back/swipe-back'
import { FileSummary } from './file-summary'
import { LocalImage } from './message-files'
import type { DraftFiles } from './use-draft-files'

const useStyles = makeStyles((look) => ({
  strip: { gap: 8, paddingBottom: 8 },
  item: {
    height: 64,
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: look.line,
    overflow: 'hidden',
    backgroundColor: look.surface,
  },
  picture: { width: 64, height: 64 },
  file: { width: 184, flexDirection: 'row', alignItems: 'center', gap: 8, paddingLeft: 12 },
}))

/** Các file đã chọn, nằm ngay trên ô nhập. */
export function DraftStrip({ draft }: { draft: DraftFiles }) {
  const { t } = useLocale()
  const styles = useStyles()
  if (draft.files.length === 0) return null
  return (
    <SideScroll>
      <ScrollView
        horizontal
        keyboardShouldPersistTaps="always"
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.strip}
      >
        {draft.files.map((file) => (
          <View key={file.key} style={styles.item}>
            {kindOf(file) === 'image' ? (
              <View style={styles.picture}>
                <LocalImage file={file} />
              </View>
            ) : (
              <View style={styles.file}>
                <FileSummary file={file} />
              </View>
            )}
            <IconButton
              icon="close"
              label={t('files.remove', { name: file.name })}
              onPress={() => draft.remove(file)}
            />
          </View>
        ))}
      </ScrollView>
    </SideScroll>
  )
}
