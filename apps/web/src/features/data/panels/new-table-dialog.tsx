import {
  dataApi,
  describeError,
  PRIMARY_TYPES,
  readPasted,
  TYPE_ICONS,
  typeLabel,
} from '@simple/chat-core'
import type { FieldType } from '@simple/contracts'
import { currencyFor, formatNumber } from '@simple/contracts/table-values'
import { Button, Dialog, Select, TextArea, TextField } from '@simple/ui-web'
import { type FormEvent, useMemo, useState } from 'react'
import { useLocale } from '../../../app/locale'
import { useTask } from '../../../lib/use-task'
import { FormError } from '../../auth/form-error'
import { useDataStore } from '../use-data'

const BATCH = 500
/** Loại đọc được từ chữ dán vào. Cột chọn một thì đổi sau khi tạo, để tự lấy các chữ làm lựa chọn. */
const PASTED: readonly FieldType[] = ['text', 'number', 'money', 'date', 'check', 'phone']

/** Tạo bảng trống, hoặc dán từ Excel: dòng đầu thành tên cột, loại cột được đoán sẵn. */
export function NewTableDialog(props: {
  baseId: string
  onClose: () => void
  onImport: () => void
  onCreated: (tableId: string) => void
}) {
  const { t, locale } = useLocale()
  const store = useDataStore()
  const [name, setName] = useState('')
  const [text, setText] = useState('')
  const [types, setTypes] = useState<Record<number, FieldType>>({})
  const [sent, setSent] = useState<number>()
  const { busy, error, run } = useTask()
  const pasted = useMemo(() => readPasted(text, t('data.column')), [text, t])
  const fields = pasted.fields.map((field, index) => ({
    ...field,
    type: types[index] ?? field.type,
  }))
  const typed = fields.map((field) =>
    field.type === 'money' ? { ...field, currency: field.currency ?? currencyFor(locale) } : field,
  )

  const submit = (event: FormEvent) => {
    event.preventDefault()
    void run(async () => {
      const table = await dataApi.createTable(props.baseId, {
        name: name.trim(),
        fields: text.trim() ? typed : [{ name: t('data.firstField'), type: 'text' }],
        viewName: t('data.allRows'),
      })
      try {
        for (let i = 0; i < pasted.records.length; i += BATCH) {
          setSent(i)
          await dataApi.createRecords(table.id, pasted.records.slice(i, i + BATCH))
        }
      } catch (failure) {
        // Có ô không đọc được: bỏ bảng dở dang để sửa rồi tạo lại, không để lại bảng thiếu dòng.
        await dataApi.deleteTable(table.id).catch(() => {})
        throw failure
      } finally {
        setSent(undefined)
      }
      await store.refreshBases()
      props.onCreated(table.id)
    })
  }
  return (
    <Dialog open title={t('data.newTable')} onClose={props.onClose} closeLabel={t('common.close')}>
      <form onSubmit={submit} className="flex flex-col gap-5">
        <TextField
          label={t('data.tableName')}
          placeholder={t('data.tableExample')}
          value={name}
          onChange={setName}
          maxLength={80}
          required
          autoFocus
        />
        <Button variant="secondary" icon="upload" onClick={props.onImport} className="self-start">
          {t('data.importTable')}
        </Button>
        <TextArea
          label={t('data.pasteTable')}
          hint={t('data.pasteTableHint')}
          value={text}
          onChange={(next) => {
            setText(next)
            setTypes({})
          }}
        />
        {text.trim() && (
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-1 text-sm font-semibold">
              {t('data.pastePreview', {
                fields: fields.length,
                rows: formatNumber(pasted.records.length, locale),
              })}
            </legend>
            {fields.map((field, index) => (
              <div key={field.name} className="flex items-center gap-3">
                <span className="min-w-0 flex-1 truncate">{field.name}</span>
                <Select<FieldType>
                  compact
                  label={field.name}
                  options={(index === 0 ? PRIMARY_TYPES : PASTED).map((type) => ({
                    value: type,
                    label: t(typeLabel(type)),
                    icon: TYPE_ICONS[type],
                  }))}
                  value={field.type}
                  onChange={(type) => setTypes({ ...types, [index]: type })}
                />
              </div>
            ))}
          </fieldset>
        )}
        <FormError message={error ? describeError(t, error) : undefined} />
        <Button type="submit" loading={busy} className="self-start">
          {sent === undefined
            ? t('data.createTable')
            : t('data.sending', { count: formatNumber(sent, locale) })}
        </Button>
      </form>
    </Dialog>
  )
}
