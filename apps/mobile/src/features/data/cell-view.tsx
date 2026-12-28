import { filesOf, linksOf, shownAs } from '@simple/chat-core'
import type { CellValue, Field } from '@simple/contracts'
import { formatDate, formatMoney, formatNumber } from '@simple/contracts/table-values'
import { View } from 'react-native'
import { useLocale } from '../../state/locale'
import { makeStyles, useLook } from '../../state/theme'
import { Icon } from '../../ui/icon'
import { Txt } from '../../ui/text'
import { ChoiceChip, PersonChip } from './chips'
import { FileThumb } from './file-thumb'

const useStyles = makeStyles((look) => ({
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6, maxWidth: '100%' },
  /** Hàng xuống dòng nằm trong một hàng xuống dòng khác thì Android đo sai, nên trong thẻ chỉ một dòng. */
  oneLine: { flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 1 },
  link: {
    flexShrink: 1,
    maxWidth: '100%',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: look.line,
    paddingHorizontal: 8,
    paddingVertical: 1,
    backgroundColor: look.surface,
  },
  mark: {
    width: 22,
    height: 22,
    borderRadius: 7,
    borderWidth: 1.5,
    borderColor: look.fieldLine,
    alignItems: 'center',
    justifyContent: 'center',
  },
  marked: { borderColor: look.accent, backgroundColor: look.accent },
}))

/** Ô đánh dấu, chỉ để nhìn. Nơi chứa nó lo việc bấm. */
export function CheckMark({ on }: { on: boolean }) {
  const styles = useStyles()
  const { onAccent } = useLook()
  return (
    <View style={[styles.mark, on && styles.marked]}>
      {on && <Icon name="check" size={14} color={onAccent} />}
    </View>
  )
}

/** Trang chi tiết vẽ chừng này tên, còn lại ghi số. Bấm vào ô là thấy hết. */
const MAX_LINKED = 20

const More = ({ count }: { count: number }) =>
  count > 0 ? <Txt size={14} tone="muted">{`+${count}`}</Txt> : null

/** Cách hiện giá trị của từng loại cột, dùng chung cho thẻ và trang chi tiết. */
export function CellView(props: {
  field: Field
  value: CellValue | undefined
  overdue?: boolean
  /** Trong thẻ thì chữ gọn một dòng, trong trang chi tiết thì hiện hết. */
  short?: boolean
}) {
  const { t, locale } = useLocale()
  const styles = useStyles()
  const { value, overdue, short } = props
  const field = shownAs(props.field)
  const text = { size: short ? 15 : 16, ...(short && { numberOfLines: 1 }) }
  if (field.type === 'check') return <CheckMark on={value === true} />
  if (value === undefined || value === null) return null
  switch (field.type) {
    case 'number':
      return <Txt {...text}>{formatNumber(Number(value), locale)}</Txt>
    case 'money':
      return <Txt {...text}>{formatMoney(Number(value), field.currency, locale)}</Txt>
    case 'date':
      return (
        <Txt {...text} tone={overdue ? 'danger' : 'ink'}>
          {formatDate(String(value))}
          {overdue && t('data.overdue')}
        </Txt>
      )
    case 'select': {
      const choice = field.choices.find(({ id }) => id === value)
      return choice ? <ChoiceChip choice={choice} /> : null
    }
    case 'person':
      return <PersonChip id={String(value)} size={text.size} />
    case 'link': {
      const links = linksOf(value)
      const most = short ? 2 : MAX_LINKED
      return (
        <View style={short ? styles.oneLine : styles.row}>
          {links.slice(0, most).map(({ id, title }) => (
            <View key={id} style={styles.link}>
              <Txt size={14} numberOfLines={1}>
                {title ?? t('data.hiddenRow')}
              </Txt>
            </View>
          ))}
          <More count={links.length - most} />
        </View>
      )
    }
    case 'file':
    case 'image':
    case 'images': {
      const files = filesOf(value)
      return (
        <View style={short ? styles.oneLine : styles.row}>
          {(short ? files.slice(0, 4) : files).map((file) => (
            <FileThumb key={file.id} file={file} size={34} />
          ))}
          {short && <More count={files.length - 4} />}
        </View>
      )
    }
    default:
      return <Txt {...text}>{String(value)}</Txt>
  }
}
