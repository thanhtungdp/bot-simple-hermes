import { changesOf, changeText, describeError, issueText } from '@simple/chat-core'
import { useMemo } from 'react'
import { View } from 'react-native'
import { useStore } from 'zustand'
import { useTask } from '../../lib/use-task'
import { useLocale } from '../../state/locale'
import { makeStyles } from '../../state/theme'
import { Button } from '../../ui/button'
import { Press } from '../../ui/press'
import { Sheet } from '../../ui/sheet'
import { Txt } from '../../ui/text'
import { toast } from '../../ui/toast'
import { useChartEdit, useHolders, useIssues, useSpace } from './use-chart'

const useStyles = makeStyles(() => ({
  row: { minHeight: 56, paddingHorizontal: 22, paddingVertical: 8, justifyContent: 'center' },
  body: { paddingHorizontal: 22, paddingTop: 10, gap: 8 },
  line: { flexDirection: 'row', gap: 10 },
  text: { flex: 1 },
  buttons: { paddingTop: 10, gap: 6 },
}))

/** Những chỗ còn thiếu hoặc bị trùng. Bấm một dòng thì đưa tới đúng chỗ. */
export function IssuesSheet() {
  const { t } = useLocale()
  const styles = useStyles()
  const { look } = useSpace()
  const { open, close } = useChartEdit()
  const places = useIssues()
  return (
    <Sheet title={t('chart.issues')} onClose={close}>
      {places.map(({ key, issue, all }) => {
        const { seatId, departmentId, title } = issue
        return (
          <Press
            key={key}
            style={styles.row}
            onPress={() => {
              open(seatId ? { kind: 'seat', seatId } : null)
              if (seatId) look({ seatId })
              else if (departmentId) look({ departmentId })
            }}
          >
            <Txt weight={600} numberOfLines={1}>
              {title}
            </Txt>
            <Txt size={14} tone="muted">
              {all.map((one) => issueText(t, one)).join(' · ')}
            </Txt>
          </Press>
        )
      })}
    </Sheet>
  )
}

/** Xem lại các thay đổi rồi cho cả công ty thấy. */
export function PublishSheet() {
  const { t } = useLocale()
  const styles = useStyles()
  const { model } = useSpace()
  const { holderOf } = useHolders()
  const { edit, close } = useChartEdit()
  const { busy, error, run } = useTask()
  const chart = useStore(model.store, (state) => state.chart)
  const changes = useMemo(() => (chart?.draft ? changesOf(chart.live, chart.draft) : []), [chart])
  const onlyLayout = changes.every(({ kind }) => kind === 'layout')
  const publish = async () => {
    await model.publish()
    close()
    toast(t('chart.published'))
  }
  const discard = () => {
    close()
    edit((draft) => model.store.getState().chart?.live ?? draft)
    toast(t('chart.discarded'))
  }
  return (
    <Sheet
      title={
        onlyLayout ? t('chart.publishLayout') : t('chart.publishTitle', { count: changes.length })
      }
      onClose={close}
    >
      <View style={styles.body}>
        {!onlyLayout &&
          changes.map((change, index) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: danh sách chỉ để đọc
            <View key={index} style={styles.line}>
              <Txt tone="muted">•</Txt>
              <Txt style={styles.text}>{changeText(t, holderOf, change)}</Txt>
            </View>
          ))}
        {Boolean(error) && <Txt tone="danger">{describeError(t, error)}</Txt>}
        <View style={styles.buttons}>
          <Button loading={busy} onPress={() => void run(publish)}>
            {t('chart.publish')}
          </Button>
          <Button variant="quiet" disabled={busy} onPress={discard}>
            {t('chart.discard')}
          </Button>
        </View>
      </View>
    </Sheet>
  )
}
