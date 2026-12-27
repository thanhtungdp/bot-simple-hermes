import { describeError, isEmptyChart } from '@simple/chat-core'
import { useEffect, useState } from 'react'
import { ActivityIndicator, StyleSheet, View } from 'react-native'
import { useKeyboardState } from 'react-native-keyboard-controller'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useStore } from 'zustand'
import { useLocale } from '../../state/locale'
import { makeStyles, useLook } from '../../state/theme'
import { Button } from '../../ui/button'
import { useFloatHeight } from '../../ui/float'
import { Txt } from '../../ui/text'
import { ChartCanvas } from './chart-canvas'
import { ChartHeader } from './chart-header'
import { ChartSheets } from './chart-sheets'
import { Start } from './start'
import { useChartSync, useEditing, useShownChart, useSpace } from './use-chart'

const useStyles = makeStyles((look) => ({
  pane: { flex: 1, backgroundColor: look.wall },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 14, padding: 24 },
  over: { ...StyleSheet.absoluteFill, pointerEvents: 'none' },
  text: { textAlign: 'center' },
}))

/** Chưa đọc được sơ đồ. Máy chủ trước 0.43 thì chưa có mục này. */
function Unread({ failed }: { failed: unknown }) {
  const { t } = useLocale()
  const styles = useStyles()
  const { accent } = useLook()
  const { model } = useSpace()
  if (!failed) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={accent} size="large" />
      </View>
    )
  }
  const old = failed instanceof Error && 'status' in failed && failed.status === 404
  return (
    <View style={styles.center}>
      <Txt style={styles.text}>{old ? t('chart.oldServer') : describeError(t, failed)}</Txt>
      <Button small variant="secondary" onPress={() => void model.load()}>
        {t('common.retry')}
      </Button>
    </View>
  )
}

/** Mục Sơ đồ: nền kéo thả nằm kín màn hình, đầu trang và các tấm trượt là của app. */
export function ChartPane() {
  const styles = useStyles()
  const { accent } = useLook()
  const { bottom } = useSafeAreaInsets()
  const { model, ui } = useSpace()
  useChartSync()
  const chart = useStore(model.store, (state) => state.chart)
  const failed = useStore(model.store, (state) => state.failed)
  const blank = useStore(ui, (state) => state.blank)
  const editing = useEditing()
  const empty = isEmptyChart(useShownChart())
  const [head, setHead] = useState(useFloatHeight())
  const keyboard = useKeyboardState((state) => (state.isVisible ? state.height : 0))
  const drawn = Boolean(chart) && !(empty && !(blank && editing))
  const [painted, setPainted] = useState(false)
  useEffect(() => {
    if (!drawn) setPainted(false)
  }, [drawn])
  return (
    <View style={styles.pane}>
      {!chart && <Unread failed={failed} />}
      {chart && !drawn && <Start drafted={!editing && !isEmptyChart(chart.draft)} />}
      {drawn && (
        <ChartCanvas
          top={head}
          bottom={Math.max(bottom, keyboard)}
          onDrawn={() => setPainted(true)}
        />
      )}
      {drawn && !painted && (
        <View style={[styles.center, styles.over]}>
          <ActivityIndicator color={accent} size="large" />
        </View>
      )}
      {/* Bản đang dùng còn trống vẫn phải chuyển qua lại được với bản nháp. */}
      <ChartHeader bare={!drawn && isEmptyChart(chart?.draft)} onHeight={setHead} />
      <ChartSheets />
    </View>
  )
}
