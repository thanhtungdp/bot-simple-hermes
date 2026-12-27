import { sampleChart } from '@simple/chat-core'
import { View } from 'react-native'
import { useLocale } from '../../state/locale'
import { useMe } from '../../state/session'
import { makeStyles, useLook } from '../../state/theme'
import { Button } from '../../ui/button'
import { Icon } from '../../ui/icon'
import { Txt } from '../../ui/text'
import { useCanEdit, useChartEdit, useSpace } from './use-chart'

const useStyles = makeStyles(() => ({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 16, padding: 24 },
  text: { textAlign: 'center' },
  choices: {
    gap: 10,
    alignSelf: 'stretch',
    maxWidth: 320,
    width: '100%',
    marginHorizontal: 'auto',
  },
}))

/** Khi chưa có gì trên sơ đồ. `drafted` là đã có bản nháp nhưng chưa công bố. */
export function Start({ drafted }: { drafted: boolean }) {
  const { t } = useLocale()
  const styles = useStyles()
  const { accent } = useLook()
  const { id } = useMe()
  const canEdit = useCanEdit()
  const { ui } = useSpace()
  const { edit } = useChartEdit()
  const inviting = canEdit && !drafted
  return (
    <View style={styles.center}>
      <Icon name="orgChart" size={52} color={accent} />
      <Txt size={18} weight={600} style={styles.text}>
        {t(inviting ? 'chart.start' : 'chart.none')}
      </Txt>
      {inviting && (
        <View style={styles.choices}>
          <Button
            onPress={() => {
              ui.setState({ editing: true })
              edit(() => sampleChart(t, id))
            }}
          >
            {t('chart.startSample')}
          </Button>
          <Button variant="secondary" onPress={() => ui.setState({ editing: true, blank: true })}>
            {t('chart.startEmpty')}
          </Button>
        </View>
      )}
    </View>
  )
}
