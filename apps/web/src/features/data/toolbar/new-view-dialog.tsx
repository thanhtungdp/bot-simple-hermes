import { dataApi, describeError } from '@simple/chat-core'
import type { Table, View, ViewConfig, ViewType } from '@simple/contracts'
import { VIEW_TYPES } from '@simple/contracts/table-values'
import { Button, cx, Dialog, Icon, Select, TextField } from '@simple/ui-web'
import { type FormEvent, useState } from 'react'
import { useLocale } from '../../../app/locale'
import { useTask } from '../../../lib/use-task'
import { fieldOption, groupFields } from '../panels/field-types'
import { useDataStore } from '../use-data'
import { ViewIcon } from '../view-icon'

/** Đặt tên, chọn kiểu xem, và chọn cột để chia nhóm khi kiểu đó cần. */
export function NewViewDialog(props: {
  table: Table
  /** Cách xem mới bắt đầu bằng bộ lọc và cách sắp xếp đang mở. */
  config: ViewConfig
  onClose: () => void
  onCreated: (view: View) => void
}) {
  const { t } = useLocale()
  const store = useDataStore()
  const { table, config, onClose } = props
  const [type, setType] = useState<ViewType>('grid')
  const [name, setName] = useState('')
  const [picked, setPicked] = useState('')
  const { busy, error, run } = useTask()
  const groups = groupFields(type, table.fields)
  const by = groups.find(({ id }) => id === picked) ?? groups[0]
  const missing = (kind: ViewType) =>
    (kind === 'kanban' || kind === 'calendar') && groupFields(kind, table.fields).length === 0
      ? t(`data.needs.${kind}`)
      : undefined
  const submit = (event: FormEvent) => {
    event.preventDefault()
    void run(async () => {
      const { filter, sorts, hidden } = config
      const view = await dataApi.createView(table.id, {
        name: name.trim() || t(`data.view.${type}`),
        type,
        config: { filter, sorts, hidden, ...(by && { by: by.id }) },
      })
      await store.refreshTable(table.id)
      props.onCreated(view)
    })
  }
  return (
    <Dialog open title={t('data.newView')} onClose={onClose} closeLabel={t('common.close')}>
      <form onSubmit={submit} className="flex flex-col gap-5">
        <TextField
          label={t('data.viewName')}
          placeholder={t(`data.view.${type}`)}
          value={name}
          onChange={setName}
          maxLength={80}
          autoFocus
          error={error ? describeError(t, error) : undefined}
        />
        <fieldset>
          <legend className="mb-2 text-sm font-semibold">{t('data.viewType')}</legend>
          <div className="flex flex-col gap-2">
            {VIEW_TYPES.map((kind) => (
              <button
                key={kind}
                type="button"
                aria-pressed={kind === type}
                disabled={Boolean(missing(kind))}
                onClick={() => setType(kind)}
                className={cx(
                  'flex min-h-13 items-center gap-3 rounded-2xl border-2 px-4 text-left disabled:opacity-55',
                  kind === type ? 'border-accent' : 'border-line',
                )}
              >
                <ViewIcon type={kind} size={22} />
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold">{t(`data.view.${kind}`)}</span>
                  {missing(kind) && (
                    <span className="block text-[13px] text-muted">{missing(kind)}</span>
                  )}
                </span>
                {kind === type && (
                  <span className="text-accent">
                    <Icon name="check" size={20} />
                  </span>
                )}
              </button>
            ))}
          </div>
        </fieldset>
        {by && (
          <Select
            label={t(type === 'calendar' ? 'data.dateBy' : 'data.groupBy')}
            options={groups.map(fieldOption)}
            value={by.id}
            onChange={setPicked}
          />
        )}
        <Button type="submit" loading={busy} className="self-start">
          {t('data.createView')}
        </Button>
      </form>
    </Dialog>
  )
}
