import { type TableRows, toInput } from '@simple/chat-core'
import type { Table, TableRecord } from '@simple/contracts'
import { isFixed } from '@simple/contracts/table-values'
import * as Clipboard from 'expo-clipboard'
import { router } from 'expo-router'
import { useState } from 'react'
import { useAct } from '../../lib/act'
import { serverOrigin } from '../../lib/server'
import { useLocale } from '../../state/locale'
import { IconButton } from '../../ui/button'
import { ActionRow, Sheet } from '../../ui/sheet'
import { toast } from '../../ui/toast'

/** Các việc khác với dòng đang mở: chép link, nhân bản, xóa. */
export function RecordMenu(props: { table: Table; rows: TableRows; record: TableRecord }) {
  const { t } = useLocale()
  const act = useAct()
  const [open, setOpen] = useState(false)
  const { table, rows, record } = props
  const run = (task: () => Promise<unknown>) => () => {
    setOpen(false)
    void act(task)
  }
  const copyLink = async () => {
    await Clipboard.setStringAsync(`${serverOrigin()}/data/${table.id}/r/${record.id}`)
    toast(t('data.linkCopied'))
  }
  const duplicate = async () => {
    const copy = Object.fromEntries(
      table.fields
        .filter((field) => !isFixed(field))
        .map((field) => [field.id, toInput(record.fields[field.id])]),
    )
    const [primary] = table.fields
    const name = primary?.type === 'text' && !primary.locked ? record.fields[primary.id] : undefined
    if (primary && typeof name === 'string' && name) copy[primary.id] = t('data.copyOf', { name })
    const id = await rows.add(copy)
    if (id) router.replace({ pathname: '/row/[id]', params: { id, tableId: table.id } })
  }
  const remove = async () => {
    if (!(await rows.remove([record.id]))) return
    toast(t('data.rowDeleted'))
    router.back()
  }
  return (
    <>
      <IconButton icon="more" label={t('data.moreRow')} onPress={() => setOpen(true)} />
      {open && (
        <Sheet onClose={() => setOpen(false)}>
          <ActionRow icon="link" label={t('link.copy')} onPress={run(copyLink)} />
          {table.level === 'edit' && (
            <>
              <ActionRow icon="duplicate" label={t('data.duplicate')} onPress={run(duplicate)} />
              <ActionRow danger icon="trash" label={t('data.deleteRow')} onPress={run(remove)} />
            </>
          )}
        </Sheet>
      )}
    </>
  )
}
