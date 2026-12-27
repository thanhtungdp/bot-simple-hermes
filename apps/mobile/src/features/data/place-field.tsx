import { dataApi } from '@simple/chat-core'
import type { CellValue, Field } from '@simple/contracts'
import {
  formatLocation,
  locationOf,
  mapLink,
  parseLocation,
  shortMapLink,
} from '@simple/contracts/table-values'
import * as Linking from 'expo-linking'
import { useEffect, useRef, useState } from 'react'
import { View } from 'react-native'
import { useAct } from '../../lib/act'
import { useLocale } from '../../state/locale'
import { makeStyles } from '../../state/theme'
import { IconButton } from '../../ui/button'
import { toast } from '../../ui/toast'
import { pickPlace } from './pick-place-screen'
import { TypeBox } from './type-box'

const useStyles = makeStyles(() => ({
  line: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  grow: { flex: 1 },
}))

/** Ô vị trí: gõ tọa độ, dán link Google Maps, hoặc mở bản đồ để chọn. */
export function PlaceField(props: {
  field: Field
  value: CellValue | undefined
  onChange: (value: CellValue) => void
  onBad?: ((bad: boolean) => void) | undefined
}) {
  const { t } = useLocale()
  const styles = useStyles()
  const act = useAct()
  const { field, onChange } = props
  const value = typeof props.value === 'string' ? props.value : ''
  const [bad, setBad] = useState(false)
  const typed = useRef(value)
  /** Link đang nhờ máy chủ mở, để rời ô không hỏi lại lần nữa. */
  const asked = useRef('')
  const mark = (next: boolean) => {
    if (next !== bad) props.onBad?.(next)
    setBad(next)
  }
  const keep = (next: string | null) => {
    typed.current = next ?? ''
    mark(false)
    if ((next ?? '') !== value) onChange(next)
  }
  const refuse = (text: string) => {
    mark(true)
    toast(shortMapLink(text) ? t('map.notFound') : t('data.notRead', { name: field.name }))
  }
  const read = (text: string, done: boolean) => {
    typed.current = text
    if (!text.trim()) return done && keep(null)
    const known = parseLocation(text)
    // Đang gõ dở một cặp số thì chưa ghi, còn dán link là đủ ngay.
    if (known) return done || /https?:/.test(text) ? keep(formatLocation(known)) : mark(false)
    const short = shortMapLink(text)
    if (!short) return done ? refuse(text) : mark(false)
    if (asked.current === text) return
    asked.current = text
    dataApi.resolveMapLink(short).then(
      ({ location }) => (location ? keep(location) : refuse(text)),
      () => refuse(text),
    )
  }
  // Rời trang khi đang gõ dở thì điện thoại không báo ô mất tiêu điểm, nên lưu nốt ở đây.
  const leave = useRef(() => {})
  useEffect(() => {
    leave.current = () => {
      const known = parseLocation(typed.current)
      if (known && formatLocation(known) !== value) onChange(formatLocation(known))
    }
  })
  useEffect(() => () => leave.current(), [])
  const spot = locationOf(value)
  return (
    <View style={styles.line}>
      <View style={styles.grow}>
        <TypeBox
          key={value}
          field={field}
          label={field.name}
          start={value}
          placeholder={t('map.paste')}
          bad={bad}
          onText={(text) => read(text, false)}
          onDone={() => typed.current !== value && read(typed.current, true)}
        />
      </View>
      <IconButton
        icon="mapView"
        label={t('map.pick')}
        onPress={() => pickPlace({ title: field.name, value: value || null, onPick: keep })}
      />
      {spot && (
        <IconButton
          icon="openTab"
          label="Google Maps"
          onPress={() => void act(() => Linking.openURL(mapLink(spot)))}
        />
      )}
    </View>
  )
}
