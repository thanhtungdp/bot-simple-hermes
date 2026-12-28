import { cellText, filesOf, isOverdue, type NameOf, type TableRows } from '@simple/chat-core'
import type { CellValue, Field, TableRecord } from '@simple/contracts'
import { formatDate, kindOf } from '@simple/contracts/table-values'
import { Image } from 'expo-image'
import { memo } from 'react'
import { View } from 'react-native'
import { useStore } from 'zustand'
import { useLocale } from '../../state/locale'
import { makeStyles } from '../../state/theme'
import { Press } from '../../ui/press'
import { Txt } from '../../ui/text'
import { remoteSource } from '../files/message-files'
import { CellView } from './cell-view'
import { FileThumb, isPicture } from './file-thumb'
import { useNameOf } from './use-data'

const MAX_VALUES = 8
const THUMB = 60

const useStyles = makeStyles((look) => ({
  wrap: { paddingHorizontal: 12, paddingBottom: 10 },
  card: {
    minHeight: 64,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: look.line,
    backgroundColor: look.surface,
    justifyContent: 'center',
  },
  flat: { borderWidth: 0 },
  /** Cao gần bằng thẻ thật, để dữ liệu về thì danh sách không nhảy. */
  waiting: { minHeight: 94, gap: 12, padding: 14 },
  bar: { height: 12, borderRadius: 6, backgroundColor: look.secondary },
  cover: { width: '100%', aspectRatio: 16 / 10, backgroundColor: look.secondary },
  body: { flexDirection: 'row', gap: 12, padding: 14 },
  words: { flex: 1, gap: 7 },
  values: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6, columnGap: 12 },
  value: { flexDirection: 'row', alignItems: 'center', gap: 5, maxWidth: '100%' },
  day: { paddingTop: 6, paddingBottom: 8, paddingHorizontal: 4 },
}))

/** Số và ô đánh dấu đứng một mình thì không rõ là gì, nên kèm tên cột. Nhiều cột tiền cũng vậy. */
const isBare = (field: Field, shown: readonly Field[]) => {
  const kind = kindOf(field)
  if (kind === 'number' || kind === 'check') return true
  const alike = kind === 'money' || kind === 'date'
  return alike && shown.filter((item) => kindOf(item) === kind).length > 1
}

interface FaceProps {
  /** Mọi cột của bảng, cột đầu là tên dòng. */
  all: readonly Field[]
  record: TableRecord
  fields: readonly Field[]
  /** Ảnh đầu tiên hiện to phía trên. */
  gallery?: boolean
  /** Nằm trong một tấm khác thì không cần viền. */
  flat?: boolean
  onOpen: (id: string) => void
}

/** Tên, ảnh và các giá trị của một dòng. */
export function CardFace({ all, record, fields, gallery, flat, onOpen }: FaceProps) {
  const { t, locale } = useLocale()
  const nameOf = useNameOf()
  const styles = useStyles()
  const [primary] = all
  const title = primary && cellText(primary, record.fields[primary.id], nameOf, locale)
  const pictures = fields.filter(({ type }) => type === 'image' || type === 'images')
  const cover = pictures.flatMap(({ id }) => filesOf(record.fields[id])).find(isPicture)
  const filled = fields.filter((field) => {
    const value = record.fields[field.id]
    return !pictures.includes(field) && value !== undefined && value !== null && value !== false
  })
  return (
    <Press onPress={() => onOpen(record.id)} style={[styles.card, flat && styles.flat]}>
      {gallery && cover && (
        <Image
          source={remoteSource(cover.id, cover.hasPreview ? '?preview=true' : '')}
          recyclingKey={cover.id}
          cachePolicy="memory-disk"
          contentFit="cover"
          style={styles.cover}
        />
      )}
      <View style={styles.body}>
        <View style={styles.words}>
          <Txt weight={700} numberOfLines={2}>
            {title || t('data.unnamed')}
          </Txt>
          {filled.length > 0 && (
            <View style={styles.values}>
              {filled.slice(0, MAX_VALUES).map((field) => (
                <View key={field.id} style={styles.value}>
                  {isBare(field, fields) && (
                    <Txt size={14} tone="muted" numberOfLines={1} style={{ flexShrink: 1 }}>
                      {field.name}
                    </Txt>
                  )}
                  <CellView
                    short
                    field={field}
                    value={record.fields[field.id]}
                    overdue={isOverdue(field, record, all)}
                  />
                </View>
              ))}
            </View>
          )}
        </View>
        {!gallery && cover && <FileThumb file={cover} size={THUMB} />}
      </View>
    </Press>
  )
}

const sameGroup = (a: CellValue | undefined, b: CellValue | undefined) =>
  a === b || JSON.stringify(a ?? null) === JSON.stringify(b ?? null)

function GroupHead(props: {
  field: Field
  value: CellValue | undefined
  level: number
  nameOf: NameOf
}) {
  const { t, locale } = useLocale()
  const styles = useStyles()
  const { field, value, level, nameOf } = props
  const text = field.type === 'date' && value ? formatDate(String(value)) : ''
  return (
    <Txt
      size={level === 0 ? 16 : 14}
      weight={700}
      tone={level === 0 ? 'ink' : 'muted'}
      numberOfLines={1}
      style={styles.day}
    >
      {text || cellText(field, value, nameOf, locale) || t('data.laneEmpty')}
    </Txt>
  )
}

/** Một dòng của bảng. Tự nghe đúng dòng của mình nên người khác sửa thì chỉ thẻ đó vẽ lại. */
export const RecordCard = memo(function RecordCard(props: {
  /** Mọi cột của bảng, cột đầu là tên dòng. */
  all: readonly Field[]
  rows: TableRows
  index: number
  fields: readonly Field[]
  /** Ảnh đầu tiên hiện to phía trên. */
  gallery: boolean
  /** Các cột đang chia nhóm: dòng đầu của mỗi nhóm có thêm tiêu đề. */
  groupBy: readonly Field[]
  onOpen: (id: string) => void
}) {
  const styles = useStyles()
  const { all, rows, index, fields, gallery, groupBy, onOpen } = props
  const record = useStore(rows.store, () => rows.rowAt(index))
  const nameOf = useNameOf()
  // Chỉ tiêu đề đổi thì thẻ mới vẽ lại, nên so bằng một chuỗi.
  const changed = useStore(rows.store, () => {
    const now = rows.rowAt(index)
    if (!now || groupBy.length === 0) return -1
    const above = index > 0 ? rows.rowAt(index - 1) : undefined
    if (index > 0 && !above) return -1
    return groupBy.findIndex(({ id }) => !above || !sameGroup(now.fields[id], above.fields[id]))
  })
  if (!record) {
    return (
      <View style={styles.wrap}>
        <View style={[styles.card, styles.waiting]}>
          <View style={[styles.bar, { width: '45%' }]} />
          <View style={[styles.bar, { width: '80%' }]} />
        </View>
      </View>
    )
  }
  return (
    <View style={styles.wrap}>
      {changed >= 0 &&
        groupBy
          .slice(changed)
          .map((field, step) => (
            <GroupHead
              key={field.id}
              field={field}
              value={record.fields[field.id]}
              level={changed + step}
              nameOf={nameOf}
            />
          ))}
      <CardFace all={all} record={record} fields={fields} gallery={gallery} onOpen={onOpen} />
    </View>
  )
})
