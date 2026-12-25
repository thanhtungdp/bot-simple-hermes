import { View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useLocale } from '../../state/locale'
import { makeStyles } from '../../state/theme'
import { Library } from './library'

const useStyles = makeStyles((look) => ({
  pane: { flex: 1, backgroundColor: look.pane },
}))

/** Mọi ảnh, file và link ở những nơi mình đang tham gia. */
export function FilesPane() {
  const { t } = useLocale()
  const styles = useStyles()
  const { top, left } = useSafeAreaInsets()
  return (
    <View style={[styles.pane, { paddingTop: top + 6, paddingLeft: left }]}>
      <Library title={t('nav.files')} />
    </View>
  )
}
