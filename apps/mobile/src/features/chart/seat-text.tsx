import { cleanName, editSeat } from '@simple/chat-core'
import { MAX_DUTIES, type Seat } from '@simple/contracts'
import { useEffect, useRef, useState } from 'react'
import { View } from 'react-native'
import { useLocale } from '../../state/locale'
import { makeStyles } from '../../state/theme'
import { Button, IconButton } from '../../ui/button'
import { Field } from '../../ui/field'
import { Txt } from '../../ui/text'
import { useChartEdit } from './use-chart'

const useStyles = makeStyles(() => ({ duties: { gap: 8 }, add: { alignSelf: 'flex-start' } }))

/**
 * Giữ chữ đang gõ, kể cả lúc còn trống hay có dấu cách ở cuối. Bản nháp đổi từ nơi khác thì lấy theo bản
 * nháp.
 */
function useTyped<T>(value: T, commit: (value: T) => T) {
  const [typed, setTyped] = useState(value)
  const sent = useRef(JSON.stringify(value))
  const now = JSON.stringify(value)
  useEffect(() => {
    if (now === sent.current) return
    sent.current = now
    setTyped(JSON.parse(now) as T)
  }, [now])
  const type = (next: T) => {
    setTyped(next)
    sent.current = JSON.stringify(commit(next))
  }
  return [typed, type, setTyped] as const
}

/** Tên, mục đích và các trách nhiệm của một ghế. Gõ tới đâu lưu tới đó. */
export function SeatText({ seat }: { seat: Seat }) {
  const { t } = useLocale()
  const styles = useStyles()
  const { edit } = useChartEdit()
  const { id } = seat
  const save = (change: Partial<Seat>, field: string) =>
    edit((chart) => editSeat(chart, id, change), `${id} ${field}`)

  const [title, setTitle, resetTitle] = useTyped(seat.title, (text) => {
    const next = cleanName(text)
    if (!next) return seat.title
    save({ title: next }, 'title')
    return next
  })
  const [goal, setGoal] = useTyped(seat.goal, (text) => {
    const next = text.trim()
    save({ goal: next }, 'goal')
    return next
  })
  const [duties, setDuties, showDuties] = useTyped(seat.duties, (list) => {
    const next = list.map((duty) => duty.trim()).filter(Boolean)
    save({ duties: next }, 'duties')
    return next
  })
  const [focus, setFocus] = useState(false)
  const addDuty = () => {
    if (duties.length >= MAX_DUTIES || duties.at(-1)?.trim() === '') return
    setFocus(true)
    showDuties([...duties, ''])
  }
  return (
    <>
      <Field
        label={t('chart.seatTitle')}
        value={title}
        onChangeText={setTitle}
        onEndEditing={() => !title.trim() && resetTitle(seat.title)}
        maxLength={60}
        autoCapitalize="sentences"
        // Ghế vừa thêm thì chạm vào là thay được luôn cái tên tạm.
        selectTextOnFocus={seat.title === t('chart.newSeat')}
      />
      <Field
        label={t('chart.goal')}
        value={goal}
        onChangeText={setGoal}
        maxLength={200}
        multiline
        autoCapitalize="sentences"
      />
      <View style={styles.duties}>
        <Txt size={14} weight={600}>
          {t('chart.duties')}
        </Txt>
        {duties.map((duty, index) => (
          <Field
            // biome-ignore lint/suspicious/noArrayIndexKey: các ô chỉ thêm ở cuối, chữ thì đang gõ
            key={index}
            bare
            label={t('chart.duty', { n: index + 1 })}
            value={duty}
            maxLength={120}
            autoFocus={focus && index === duties.length - 1}
            autoCapitalize="sentences"
            returnKeyType="next"
            submitBehavior="submit"
            onSubmitEditing={addDuty}
            onChangeText={(text) => setDuties(duties.map((old, at) => (at === index ? text : old)))}
            aside={
              <IconButton
                icon="close"
                label={t('chart.removeDuty', { n: index + 1 })}
                onPress={() => {
                  setFocus(false)
                  setDuties(duties.filter((_, at) => at !== index))
                }}
              />
            }
          />
        ))}
        {duties.length < MAX_DUTIES && (
          <View style={styles.add}>
            <Button small variant="quiet" icon="plus" onPress={addDuty}>
              {t('chart.addDuty')}
            </Button>
          </View>
        )}
      </View>
    </>
  )
}
