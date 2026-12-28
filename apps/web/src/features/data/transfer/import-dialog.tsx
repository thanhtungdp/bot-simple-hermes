import {
  describeError,
  guessHeader,
  type ImportColumn,
  type ImportProgress,
  ImportRun,
  planColumns,
} from '@simple/chat-core'
import type { Table } from '@simple/contracts'
import { currencyFor, formatNumber } from '@simple/contracts/table-values'
import { Button, Dialog, Select, TextField } from '@simple/ui-web'
import { type FormEvent, useEffect, useRef, useState } from 'react'
import { useLocale } from '../../../app/locale'
import { useTask } from '../../../lib/use-task'
import { FormError } from '../../auth/form-error'
import { useCanBuild, useDataStore } from '../use-data'
import { ColumnMap } from './column-map'
import { FileDrop } from './file-drop'
import type { ImportSheet } from './import.worker'
import { ImportResult } from './import-result'
import { prepareImport } from './prepare'
import { readImportFile } from './read-file'

const KEY_TYPES = ['text', 'phone', 'number', 'date', 'auto']
const HEADER_CHOICES = 15
const ADD = 'add'

interface Loaded {
  sheets: ImportSheet[]
  at: number
  header: number
  columns: ImportColumn[]
}

/** Nhập file Excel, CSV: vào bảng đang mở, hoặc thành một bảng mới của bộ dữ liệu. */
export function ImportDialog(props: {
  into: { table: Table } | { baseId: string }
  onClose: () => void
  onDone: (tableId: string) => void
}) {
  const { t, locale } = useLocale()
  const store = useDataStore()
  const builds = useCanBuild()
  const { into, onClose, onDone } = props
  const table = 'table' in into ? into.table : undefined
  const [reading, setReading] = useState(false)
  const [failure, setFailure] = useState<string>()
  const [loaded, setLoaded] = useState<Loaded>()
  const [name, setName] = useState('')
  const [keyId, setKeyId] = useState(ADD)
  const [progress, setProgress] = useState<ImportProgress>()
  const [total, setTotal] = useState(0)
  const run = useRef<ImportRun>(undefined)
  const target = useRef('')
  const { busy, error, run: start } = useTask()
  useEffect(() => () => run.current?.stop(), [])

  const plan = (sheets: ImportSheet[], at: number, header?: number): Loaded => {
    const rows = sheets[at]?.rows ?? []
    const line = header ?? guessHeader(rows)
    const columns = planColumns(rows, line, {
      fields: table?.fields,
      create: builds,
      unnamed: t('data.column'),
    })
    return { sheets, at, header: line, columns }
  }
  const pick = async (file: File) => {
    setReading(true)
    setFailure(undefined)
    try {
      const sheets = await readImportFile(file)
      if (sheets.length === 0) return setFailure(t('data.importEmpty'))
      setLoaded(plan(sheets, 0))
      setName(file.name.replace(/\.\w+$/, '').slice(0, 80))
    } catch (error) {
      const old = error instanceof Error && error.message === 'old-excel'
      setFailure(t(old ? 'data.importOldExcel' : 'data.importBad'))
    } finally {
      setReading(false)
    }
  }

  const sheet = loaded?.sheets[loaded.at]
  const used = loaded?.columns.filter((column) => column.target) ?? []
  const keys = (table?.fields ?? []).filter(
    ({ id, type, locked }) =>
      KEY_TYPES.includes(type) &&
      !locked &&
      used.some(
        (column) => column.target && 'field' in column.target && column.target.field === id,
      ),
  )
  const key = keys.some(({ id }) => id === keyId) ? keyId : undefined

  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (!loaded || !sheet) return
    void start(async () => {
      // Chạy dở thì đi tiếp, không tạo bảng hay cột thêm lần nữa.
      if (!run.current) {
        const ready = await prepareImport(
          {
            sheet,
            header: loaded.header,
            columns: loaded.columns,
            keyId: key,
            currency: currencyFor(locale),
          },
          'table' in into
            ? { table: into.table, canCreate: builds }
            : { baseId: into.baseId, name: name.trim(), viewName: t('data.allRows') },
        )
        target.current = ready.tableId
        setTotal(ready.rows.length)
        run.current = new ImportRun(ready, setProgress)
        setProgress(run.current.progress)
      }
      try {
        setProgress(await run.current.run())
      } finally {
        await store.refreshBases()
        if (table) await store.refreshTable(table.id)
      }
    })
  }
  const finished = progress !== undefined && progress.sent >= total
  const close = () => {
    run.current?.stop()
    if (target.current && progress && progress.sent > 0) onDone(target.current)
    else onClose()
  }
  return (
    <Dialog
      open
      wide={loaded !== undefined}
      title={t(table ? 'data.import' : 'data.importTable')}
      onClose={close}
      closeLabel={t('common.close')}
    >
      <form onSubmit={submit} className="flex flex-col gap-5">
        {!loaded && <FileDrop busy={reading} onFile={(file) => void pick(file)} />}
        {!loaded && <FormError message={failure} />}
        {progress && <ImportResult progress={progress} total={total} done={finished} />}
        {loaded && sheet && !progress && (
          <>
            {!table && (
              <TextField
                label={t('data.tableName')}
                value={name}
                onChange={setName}
                maxLength={80}
                required
              />
            )}
            <div className="grid grid-cols-1 gap-4 min-[600px]:grid-cols-2">
              {loaded.sheets.length > 1 && (
                <Select
                  label={t('data.importSheet')}
                  options={loaded.sheets.map((item, at) => ({ value: `${at}`, label: item.name }))}
                  value={`${loaded.at}`}
                  onChange={(at) => setLoaded(plan(loaded.sheets, Number(at)))}
                />
              )}
              <Select
                label={t('data.importHeader')}
                options={sheet.rows.slice(0, HEADER_CHOICES).map((row, at) => ({
                  value: `${at}`,
                  label: `${at + 1}. ${row.filter(Boolean).join(', ').slice(0, 60)}`,
                }))}
                value={`${loaded.header}`}
                onChange={(at) => setLoaded(plan(loaded.sheets, loaded.at, Number(at)))}
              />
              {keys.length > 0 && (
                <Select
                  label={t('data.importKey')}
                  options={[
                    { value: ADD, label: t('data.importAdd') },
                    ...keys.map((field) => ({
                      value: field.id,
                      label: t('data.importMatch', { field: field.name }),
                    })),
                  ]}
                  value={key ?? ADD}
                  onChange={setKeyId}
                />
              )}
            </div>
            <section>
              <h3 className="text-sm font-semibold">{t('data.importColumns')}</h3>
              <p className="text-[13px] text-muted">
                {t(sheet.cut ? 'data.importCut' : 'data.importColumnsHint')}
              </p>
              <ColumnMap
                columns={loaded.columns}
                table={table}
                canCreate={builds}
                onChange={(columns) => setLoaded({ ...loaded, columns })}
              />
            </section>
          </>
        )}
        <FormError message={error ? describeError(t, error) : undefined} />
        {loaded && sheet && (
          <div className="flex flex-wrap gap-2">
            {finished ? (
              <Button onClick={close}>{t('data.importFinish')}</Button>
            ) : (
              <Button type="submit" loading={busy} disabled={used.length === 0}>
                {progress
                  ? t('data.importContinue')
                  : t('data.importStart', {
                      count: formatNumber(sheet.rows.length - loaded.header - 1, locale),
                    })}
              </Button>
            )}
            {busy && progress && (
              <Button variant="secondary" onClick={() => run.current?.stop()}>
                {t('data.importStop')}
              </Button>
            )}
          </div>
        )}
      </form>
    </Dialog>
  )
}
