import { useUpdate } from '../lib/use-update'
import { useLocale } from '../state/locale'
import { makeStyles, useLook } from '../state/theme'
import { Icon } from './icon'
import { Press } from './press'
import { Txt } from './text'

const useStyles = makeStyles((look) => ({
  bar: {
    minHeight: 48,
    marginHorizontal: 12,
    marginBottom: 8,
    borderRadius: 16,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: look.selected,
  },
}))

/** Hiện khi bản mới đã tải xong về máy. */
export function UpdateBar() {
  const { t } = useLocale()
  const { accent } = useLook()
  const styles = useStyles()
  const apply = useUpdate()
  if (!apply) return null
  return (
    <Press onPress={apply} style={styles.bar}>
      <Icon name="retry" size={18} color={accent} />
      <Txt size={15} weight={600} tone="accent">
        {t('app.updateReady')}
      </Txt>
    </Press>
  )
}
