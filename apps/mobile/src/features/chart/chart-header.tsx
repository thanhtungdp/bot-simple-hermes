import { changesOf } from '@simple/chat-core'
import { useMemo } from 'react'
import { useWindowDimensions, View } from 'react-native'
import { useStore } from 'zustand'
import { useLocale } from '../../state/locale'
import { makeStyles, useLook } from '../../state/theme'
import { Button, IconButton } from '../../ui/button'
import { Capsule, FLOAT, FloatRow, TopFade } from '../../ui/float'
import { Segments } from '../../ui/segments'
import { Txt } from '../../ui/text'
import { useCanEdit, useChartEdit, useEditing, useSpace } from './use-chart'

const useStyles = makeStyles(() => ({
  head: { position: 'absolute', top: 0, left: 0, right: 0, pointerEvents: 'box-none' },
  title: { flex: 1, paddingLeft: 6, lineHeight: FLOAT },
  modes: { flexGrow: 1, flexShrink: 1, maxWidth: 340, padding: 2 },
  right: { flexDirection: 'row', alignItems: 'center', gap: 8, marginLeft: 'auto' },
  stuck: { paddingHorizontal: 16, paddingBottom: 8 },
}))

/** Chuyển bản, Công bố và Thêm, gọn trong một hàng. */
function Bar() {
  const { t } = useLocale()
  const styles = useStyles()
  const { ui, model } = useSpace()
  const editing = useEditing()
  const { open } = useChartEdit()
  // Màn hình hẹp thì bỏ số thay đổi, để tên hai bản không bị cắt.
  const narrow = useWindowDimensions().width < 400
  const chart = useStore(model.store, (state) => state.chart)
  const count = useMemo(
    () => (chart?.draft ? changesOf(chart.live, chart.draft).length : 0),
    [chart],
  )
  return (
    <>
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
      {editing && (
        <View style={styles.right}>
          {count > 0 && (
            <Button small onPress={() => open({ kind: 'publish' })}>
              {narrow ? t('chart.publish') : `${t('chart.publish')} (${count})`}
            </Button>
          )}
          <Capsule>
            <IconButton icon="plus" label={t('chart.add')} onPress={() => open({ kind: 'add' })} />
          </Capsule>
        </View>
      )}
    </>
  )
}

/** Sửa mà chưa lưu được lên máy chủ. */
function Stuck() {
  const { t } = useLocale()
  const styles = useStyles()
  const stuck = useStore(useSpace().model.store, ({ saving }) => saving === 'stuck')
  if (!stuck) return null
  return (
    <Txt size={13} tone="danger" accessibilityLiveRegion="polite" style={styles.stuck}>
      {t('chart.stuck')}
    </Txt>
  )
}

/**
 * Đầu trang nổi trên nền vẽ. Tên mục đã có ở thanh tab, nên chỉ hiện khi không có nút nào. `bare` là khi
 * chưa có gì để vẽ.
 */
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
      <TopFade color={wall} height={90} />
      <FloatRow>
        {!props.bare && canEdit ? (
          <Bar />
        ) : (
          <Txt
            size={26}
            weight={700}
            numberOfLines={1}
            accessibilityRole="header"
            style={styles.title}
          >
            {t('nav.chart')}
          </Txt>
        )}
      </FloatRow>
      {!props.bare && canEdit && <Stuck />}
    </View>
  )
}
