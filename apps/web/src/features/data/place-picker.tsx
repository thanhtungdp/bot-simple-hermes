import { dataApi } from '@simple/chat-core'
import type { CellValue, Field } from '@simple/contracts'
import {
  formatLocation,
  locationOf,
  mapLink,
  parseLocation,
  shortMapLink,
} from '@simple/contracts/table-values'
import { IconButton, Spinner, toast } from '@simple/ui-web'
import { lazy, Suspense, useRef, useState } from 'react'
import { useLocale } from '../../app/locale'

const PickMap = lazy(() => import('../map/pick-map'))

/** Đọc tọa độ gõ tay hoặc link bản đồ. Link rút gọn phải nhờ máy chủ mở ra. */
export async function readLocation(text: string): Promise<string | null> {
  const known = parseLocation(text)
  if (known) return formatLocation(known)
  const short = shortMapLink(text)
  return short ? (await dataApi.resolveMapLink(short)).location : null
}

/** Chọn vị trí: chạm trên bản đồ, gõ tọa độ, dán link Google Maps, hoặc lấy chỗ đang đứng. */
export function PlacePicker(props: {
  field: Field
  value: CellValue | undefined
  editable?: boolean
  onChange: (value: CellValue) => void
}) {
  const { t } = useLocale()
  const { field, editable = true } = props
  // Giữ riêng giá trị vừa chọn, vì ô của bảng có thể chậm một nhịp.
  const [value, setValue] = useState(() => (props.value ? String(props.value) : ''))
  const [text, setText] = useState(value)
  const [busy, setBusy] = useState(false)
  const spot = locationOf(value)
  /** Đã báo là không đọc được, nên lúc rời ô không báo lại lần nữa. */
  const refused = useRef('')

  const keep = (next: string) => {
    setValue(next)
    setText(next)
    if (next !== value) props.onChange(next || null)
  }
  const read = async (typed: string) => {
    if (typed.trim() === value) return setText(value)
    if (!typed.trim()) return keep('')
    if (typed === refused.current) return
    setBusy(true)
    const found = await readLocation(typed).catch(() => null)
    setBusy(false)
    if (found) return keep(found)
    refused.current = typed
    toast(shortMapLink(typed) ? t('map.notFound') : t('data.notRead', { name: field.name }))
  }
  const findMe = () =>
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => keep(formatLocation({ lat: coords.latitude, lng: coords.longitude })),
      () => toast(t('map.noMine')),
      { enableHighAccuracy: true, timeout: 10_000 },
    )
  return (
    <div className="flex w-96 max-w-full flex-col gap-2 p-1.5">
      <div className="flex items-center gap-1">
        <input
          // biome-ignore lint/a11y/noAutofocus: người dùng vừa mở ô này để nhập
          autoFocus={matchMedia('(pointer: fine)').matches}
          value={text}
          readOnly={!editable}
          aria-label={field.name}
          placeholder={t('map.paste')}
          onChange={(event) => {
            refused.current = ''
            setText(event.target.value)
          }}
          onPaste={(event) => {
            const pasted = event.clipboardData.getData('text/plain')
            if (!parseLocation(pasted) && !shortMapLink(pasted)) return
            event.preventDefault()
            setText(pasted)
            void read(pasted)
          }}
          onBlur={() => void read(text)}
          onKeyDown={(event) => {
            if (event.key !== 'Enter' || event.nativeEvent.isComposing) return
            event.preventDefault()
            void read(text)
          }}
          className="h-11 min-w-0 flex-1 rounded-xl border-[1.5px] border-field-line bg-surface px-3 outline-accent"
        />
        {busy && (
          <span className="grid size-11 shrink-0 place-items-center" title={t('map.reading')}>
            <Spinner size={20} />
          </span>
        )}
        {editable && !busy && (
          <IconButton icon="locate" label={t('map.mine')} onClick={findMe} className="text-muted" />
        )}
        {spot && (
          <IconButton
            icon="openTab"
            label="Google Maps"
            onClick={() => window.open(mapLink(spot), '_blank', 'noreferrer')}
            className="text-muted"
          />
        )}
        {editable && value && !busy && (
          <IconButton
            icon="trash"
            label={t('map.clear')}
            onClick={() => keep('')}
            className="text-muted"
          />
        )}
      </div>
      <div className="h-64 overflow-hidden rounded-xl bg-secondary">
        <Suspense fallback={null}>
          <PickMap value={spot} editable={editable} onPick={(next) => keep(formatLocation(next))} />
        </Suspense>
      </div>
    </div>
  )
}
