import { cellText, dataApi, describeError, isOverdue } from '@simple/chat-core'
import type { CellValue, Field, Table, TableRecord } from '@simple/contracts'
import { router, useLocalSearchParams } from 'expo-router'
import { type ReactNode, useEffect, useState } from 'react'
import { ActivityIndicator, View } from 'react-native'
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useStore } from 'zustand'
import { useLocale } from '../../state/locale'
import { makeStyles, useLook } from '../../state/theme'
import { TopFade, useFloatHeight } from '../../ui/float'
import { Card, Screen } from '../../ui/screen'
import { Segments } from '../../ui/segments'
import { Txt } from '../../ui/text'
import { Header } from '../chat/header'
import { FieldInput } from './field-input'
import { RecordComments, useCommentCount } from './record-comments'
import { RecordHistory } from './record-history'
import { RecordMenu } from './record-menu'
import { RelatedRecords } from './related-records'
import { useNameOf, useTable, useTableChanges, useTableRows } from './use-data'

const TABS = ['details', 'comments', 'history'] as const
type Tab = (typeof TABS)[number]
type Params = { id: string; tableId: string; tab?: string; at?: string; key?: string }

const useStyles = makeStyles((look) => ({
  page: { flex: 1, backgroundColor: look.wall },
  head: { position: 'absolute', top: 0, left: 0, right: 0, pointerEvents: 'box-none' },
  body: { width: '100%', maxWidth: 640, alignSelf: 'center', padding: 14, gap: 14 },
  tabs: { width: '100%', maxWidth: 640, alignSelf: 'center', paddingBottom: 6 },
  note: { textAlign: 'center', padding: 32 },
}))

/** Dòng nằm trong danh sách đang mở thì dùng luôn, không thì đọc riêng. */
function useRecord(table: Table, id: string) {
  const rows = useTableRows(table.id)
  const known = useStore(rows.store, () => rows.find(id))
  const [own, setOwn] = useState<TableRecord>()
  const [error, setError] = useState<unknown>()
  const [round, setRound] = useState(0)
  useTableChanges(table, () => setRound((now) => now + 1))
  const missing = !known
  // biome-ignore lint/correctness/useExhaustiveDependencies: đọc lại khi bảng vừa đổi
  useEffect(() => {
    if (!missing) return
    let current = true
    dataApi.record(table.id, id).then(
      (record) => current && setOwn(record),
      (failure) => current && setError(failure),
    )
    return () => {
      current = false
    }
  }, [table.id, id, missing, round])
  return { rows, record: known ?? own, setOwn, error }
}

/** Trang cuộn có đầu trang nổi. Đo thật vì đầu trang có thêm hàng nút chuyển mục. */
function Page({ header, children }: { header: ReactNode; children: ReactNode }) {
  const styles = useStyles()
  const look = useLook()
  const { bottom } = useSafeAreaInsets()
  const [head, setHead] = useState(useFloatHeight() + 54)
  return (
    <View style={styles.page}>
      <KeyboardAwareScrollView
        bottomOffset={90}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[styles.body, { paddingTop: head + 8, paddingBottom: bottom + 24 }]}
      >
        {children}
      </KeyboardAwareScrollView>
      <TopFade color={look.wall} height={head + 6} />
      <View style={styles.head} onLayout={({ nativeEvent }) => setHead(nativeEvent.layout.height)}>
        {header}
      </View>
    </View>
  )
}

function Opened({ table, id }: { table: Table; id: string }) {
  const { t, locale } = useLocale()
  const nameOf = useNameOf()
  const styles = useStyles()
  const { accent } = useLook()
  const { tab: asked, at, key } = useLocalSearchParams<Params>()
  // Mục đang xem nằm trên đường dẫn, để thông báo biết người dùng đã ở đúng phần bình luận.
  const tab: Tab = TABS.find((item) => item === asked) ?? 'details'
  const { rows, record, setOwn, error } = useRecord(table, id)
  const comments = useCommentCount({ tableId: table.id, id })
  const [primary] = table.fields
  const name = record && primary && cellText(primary, record.fields[primary.id], nameOf, locale)

  const change = async (field: Field, value: CellValue) => {
    if (!record) return
    setOwn({ ...record, fields: { ...record.fields, [field.id]: value } })
    if (!(await rows.edit(record, { [field.id]: value }))) setOwn(record)
  }
  const labels: Record<Tab, string> = {
    details: t('data.tab.details'),
    comments: `${t('data.tab.comments')}${comments > 0 ? ` ${comments}` : ''}`,
    history: t('data.tab.history'),
  }
  const header = (
    <>
      <Header
        showBack
        title={name || (record ? t('data.unnamed') : table.name)}
        detail={table.name}
        activity={null}
        actions={record && <RecordMenu table={table} rows={rows} record={record} />}
      />
      <View style={styles.tabs}>
        <Segments
          value={tab}
          items={TABS.map((value) => ({ value, label: labels[value] }))}
          onChange={(next) => router.setParams({ tab: next, at: '', key: '' })}
        />
      </View>
    </>
  )
  if (tab === 'comments') {
    return <RecordComments tableId={table.id} id={id} header={header} at={at} jumpKey={key} />
  }
  return (
    <Page key={tab} header={header}>
      {!record ? (
        error ? (
          <Txt tone="danger" style={styles.note}>
            {describeError(t, error)}
          </Txt>
        ) : (
          <ActivityIndicator color={accent} style={styles.note} />
        )
      ) : tab === 'details' ? (
        <>
          <Card>
            {table.fields.map((field) => (
              <FieldInput
                key={field.id}
                field={field}
                value={record.fields[field.id]}
                overdue={isOverdue(field, record, table.fields)}
                editable={table.level === 'edit'}
                onChange={(value) => void change(field, value)}
              />
            ))}
          </Card>
          <RelatedRecords tableId={table.id} id={id} />
        </>
      ) : (
        <Card>
          <RecordHistory tableId={table.id} id={id} updatedAt={record.updatedAt} />
        </Card>
      )}
    </Page>
  )
}

/** Một dòng của bảng: chi tiết để xem và sửa, bình luận có bot, lịch sử. */
export function RecordScreen() {
  const { t } = useLocale()
  const { id, tableId } = useLocalSearchParams<Params>()
  const styles = useStyles()
  const { accent } = useLook()
  const table = useTable(tableId)
  if (table) return <Opened key={id} table={table} id={id} />
  return (
    <Screen fill title="" onBack={() => router.back()}>
      {table === null ? (
        <Txt tone="muted" style={styles.note}>
          {t('data.tableGone')}
        </Txt>
      ) : (
        <ActivityIndicator color={accent} style={styles.note} />
      )}
    </Screen>
  )
}
