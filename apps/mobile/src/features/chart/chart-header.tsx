import { changesOf, tidyChart } from '@simple/chat-core'
import { useMemo } from 'react'
import { View } from 'react-native'
import { useStore } from 'zustand'
import { useLocale } from '../../state/locale'
import { makeStyles, useLook } from '../../state/theme'
import { Button, IconButton } from '../../ui/button'
import { Capsule, FloatRow, TopFade } from '../../ui/float'
import { Segments } from '../../ui/segments'
import { Txt } from '../../ui/text'
import { toast } from '../../ui/toast'
import {
  useCanEdit,
  useChartEdit,
  useEditing,
  useIssues,
  useShownChart,
  useSpace,
} from './use-chart'

const useStyles = makeStyles((look) => ({
  head: { position: 'absolute', top: 0, left: 0, right: 0, pointerEvents: 'box-none' },
  title: { flex: 1, paddingLeft: 6 },
  modes: { flex: 1, maxWidth: 440, padding: 2 },
  second: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingHorizontal: 10,
    paddingBottom: 8,
    pointerEvents: 'box-none',
  },
  count: {
    position: 'absolute',
    top: 3,
    right: 1,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    paddingHorizontal: 4,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: look.danger,
    pointerEvents: 'none',
  },
  countText: { color: look.surface },
}))

function IssuesButton() {
  const { t } = useLocale()
  const styles = useStyles()
  const { open } = useChartEdit()
  const { length } = useIssues()
  if (length === 0) return null
  return (
    <IconButton
      icon="alert"
      label={`${t('chart.issues')} (${length})`}
      onPress={() => open({ kind: 'issues' })}
      badge={
        <View style={styles.count}>
          <Txt size={11} weight={700} allowFontScaling={false} style={styles.countText}>
            {length}
          </Txt>
        </View>
      }
    />
  )
}

function Tools() {
  const { t } = useLocale()
  const space = useSpace()
  const editing = useEditing()
  const { edit, open } = useChartEdit()
  const canUndo = useStore(space.model.store, ({ past }) => past.length > 0)
  const any = useShownChart().departments.length > 0
  const tidy = () => {
    edit(tidyChart)
    space.look('all')
    toast(t('chart.tidied'))
  }
  return (
    <Capsule>
      {editing && <IssuesButton />}
      {editing && (
        <>
          <IconButton
            icon="undo"
            label={t('chart.undo')}
            disabled={!canUndo}
            onPress={space.model.undo}
          />
          <IconButton icon="tidy" label={t('chart.tidy')} disabled={!any} onPress={tidy} />
        </>
      )}
      <IconButton icon="expand" label={t('chart.fit')} onPress={() => space.look('all')} />
      {editing && (
        <IconButton icon="plus" label={t('chart.add')} onPress={() => open({ kind: 'add' })} />
      )}
    </Capsule>
  )
}

function Modes() {
  const { t } = useLocale()
  const styles = useStyles()
  const { ui, model } = useSpace()
  const editing = useEditing()
  const { open } = useChartEdit()
  const chart = useStore(model.store, (state) => state.chart)
  const stuck = useStore(model.store, ({ saving }) => saving === 'stuck')
  const count = useMemo(
    () => (chart?.draft ? changesOf(chart.live, chart.draft).length : 0),
    [chart],
  )
  return (
    <>
      <View style={styles.second}>
        <Capsule style={styles.modes}>
          <Segments
            flush
            value={editing ? 'draft' : 'live'}
            items={[
              { value: 'live', label: t('chart.live') },
              { value: 'draft', label: t('chart.draft') },
            ]}
            onChange={(mode) => ui.setState({ editing: mode === 'draft' })}
          />
        </Capsule>
        {editing && count > 0 && (
          <Button small onPress={() => open({ kind: 'publish' })}>
            {`${t('chart.publish')} (${count})`}
          </Button>
        )}
      </View>
      {stuck && (
        <View style={styles.second}>
          <Txt size={13} tone="danger" accessibilityLiveRegion="polite">
            {t('chart.stuck')}
          </Txt>
        </View>
      )}
    </>
  )
}

/** Đầu trang nổi trên nền vẽ: tên, các nút, chuyển bản và Công bố. `bare` là khi chưa có gì để vẽ. */
export function ChartHeader(props: { bare: boolean; onHeight: (height: number) => void }) {
  const { t } = useLocale()
  const styles = useStyles()
  const { wall } = useLook()
  const canEdit = useCanEdit()
  return (
    <View
      style={styles.head}
      onLayout={({ nativeEvent }) => props.onHeight(nativeEvent.layout.height)}
    >
      <TopFade color={wall} height={110} />
      <FloatRow>
        <Txt
          size={26}
          weight={700}
          numberOfLines={1}
          accessibilityRole="header"
          style={styles.title}
        >
          {t('nav.chart')}
        </Txt>
        {!props.bare && <Tools />}
      </FloatRow>
      {!props.bare && canEdit && <Modes />}
    </View>
  )
}
