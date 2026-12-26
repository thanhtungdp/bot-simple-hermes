import { dataApi } from '@simple/chat-core'
import type { RecordChange } from '@simple/contracts'
import { momentLabel } from '@simple/i18n'
import { useCallback, useEffect, useState } from 'react'
import { StyleSheet, View } from 'react-native'
import { useLocale } from '../../state/locale'
import { makeStyles } from '../../state/theme'
import { Button } from '../../ui/button'
import { Txt } from '../../ui/text'

const PAGE = 30

const useStyles = makeStyles((look) => ({
  entry: { paddingVertical: 10, gap: 2 },
  line: { borderTopWidth: StyleSheet.hairlineWidth, borderColor: look.line },
  head: { flexDirection: 'row', alignItems: 'baseline', gap: 10 },
  name: { flex: 1 },
}))

function Entry({ item, first }: { item: RecordChange; first: boolean }) {
  const { t, locale } = useLocale()
  const styles = useStyles()
  return (
    <View style={[styles.entry, !first && styles.line]}>
      <View style={styles.head}>
        <Txt size={15} weight={600} style={styles.name}>
          {item.actorName}
          {item.askedBy && <Txt size={15}>{t('data.askedBy', { name: item.askedBy })}</Txt>}
        </Txt>
        <Txt size={13} tone="muted">
          {momentLabel(item.createdAt, locale)}
        </Txt>
      </View>
      {item.action !== 'updated' && <Txt size={15}>{t(`data.did.${item.action}`)}</Txt>}
      {item.changes.map(({ field, from, to }) => (
        <Txt key={field} size={15}>
          {from
            ? t('data.changed', { field, from, to: to || t('data.blank') })
            : t('data.filled', { field, to: to || t('data.blank') })}
        </Txt>
      ))}
    </View>
  )
}

/** Ai đã đổi gì ở dòng này, mới nhất đứng trên. */
export function RecordHistory(props: { tableId: string; id: string; updatedAt: string }) {
  const { t } = useLocale()
  const { tableId, id, updatedAt } = props
  const [items, setItems] = useState<RecordChange[]>()
  const [more, setMore] = useState(false)
  const load = useCallback(
    async (before?: string) => {
      const page = await dataApi.history(tableId, id, before)
      setItems((now) => (before ? [...(now ?? []), ...page.items] : page.items))
      setMore(page.items.length === PAGE)
    },
    [tableId, id],
  )
  // Dòng vừa đổi thì lịch sử cũng dài thêm.
  // biome-ignore lint/correctness/useExhaustiveDependencies: chạy lại khi dòng đổi
  useEffect(() => {
    load().catch(() => {})
  }, [load, updatedAt])
  return (
    <>
      {items?.length === 0 && <Txt tone="muted">{t('data.noHistory')}</Txt>}
      {items?.map((item, index) => (
        <Entry key={item.id} item={item} first={index === 0} />
      ))}
      {more && (
        <Button small variant="quiet" onPress={() => void load(items?.at(-1)?.id).catch(() => {})}>
          {t('common.more')}
        </Button>
      )}
    </>
  )
}
