import { cleanName, editSeat } from '@simple/chat-core'
import { MAX_DUTIES, type Seat } from '@simple/contracts'
import { Button, IconButton, TextArea, TextField } from '@simple/ui-web'
import { useEffect, useRef, useState } from 'react'
import { useLocale } from '../../app/locale'
import { useChartEdit } from './chart-context'

/**
 * Giữ chữ đang gõ, kể cả lúc còn trống hay có dấu cách ở cuối. Bản nháp đổi từ nơi khác, ví dụ
 * bấm Hoàn tác, thì lấy theo bản nháp.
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
  /** Ghế vừa thêm thì gõ tên được ngay. Điện thoại thì không, kẻo bàn phím che hết. */
  const [naming] = useState(
    () => seat.title === t('chart.newSeat') && matchMedia('(pointer: fine)').matches,
  )

  return (
    <>
      <TextField
        label={t('chart.seatTitle')}
        autoFocus={naming}
        onFocus={(event) => naming && event.target.select()}
        value={title}
        onChange={setTitle}
        onBlur={() => !title.trim() && resetTitle(seat.title)}
        maxLength={60}
      />
      <TextArea short label={t('chart.goal')} value={goal} onChange={setGoal} maxLength={200} />
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1.5 text-sm font-semibold">{t('chart.duties')}</legend>
        {duties.map((duty, index) => (
          <div key={index} className="flex items-center gap-1">
            <input
              aria-label={t('chart.duty', { n: index + 1 })}
              value={duty}
              maxLength={120}
              // biome-ignore lint/a11y/noAutofocus: người dùng vừa bấm thêm trách nhiệm
              autoFocus={focus && index === duties.length - 1}
              onChange={(event) => setDuties(duties.with(index, event.target.value))}
              onKeyDown={(event) => {
                if (event.key !== 'Enter' || event.nativeEvent.isComposing) return
                event.preventDefault()
                if (duties.length >= MAX_DUTIES || !duty.trim()) return
                setFocus(true)
                showDuties([...duties, ''])
              }}
              className="h-11 min-w-0 flex-1 rounded-[14px] border-[1.5px] border-field-line bg-field px-3.5"
            />
            <IconButton
              icon="close"
              label={t('chart.removeDuty', { n: index + 1 })}
              onClick={() => setDuties(duties.toSpliced(index, 1))}
              className="text-muted"
            />
          </div>
        ))}
        {duties.length < MAX_DUTIES && (
          <Button
            variant="quiet"
            icon="plus"
            className="-ml-5 self-start"
            onClick={() => {
              setFocus(true)
              showDuties([...duties, ''])
            }}
          >
            {t('chart.addDuty')}
          </Button>
        )}
      </fieldset>
    </>
  )
}
