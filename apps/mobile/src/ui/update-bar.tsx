import { useUpdate } from '../lib/use-update'
import { useLocale } from '../state/locale'
import { makeStyles, OnSelected, useLook } from '../state/theme'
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
  const styles = useStyles()
  const apply = useUpdate()
  if (!apply) return null
  return (
    <Press onPress={apply} style={styles.bar}>
      <OnSelected>
        <Invite />
      </OnSelected>
    </Press>
  )
}

function Invite() {
  const { t } = useLocale()
  const { accent } = useLook()
  return (
    <>
      <Icon name="retry" size={18} color={accent} />
      <Txt size={15} weight={600} tone="accent" style={{ flexShrink: 1 }}>
        {t('app.updateReady')}
      </Txt>
    </>
  )
}
