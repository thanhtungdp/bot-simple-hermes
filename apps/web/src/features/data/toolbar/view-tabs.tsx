import { dataApi, describeError } from '@simple/chat-core'
import type { Table, View } from '@simple/contracts'
import { cx, Icon, PopupButton, PopupItem, toast } from '@simple/ui-web'
import { type FormEvent, useState } from 'react'
import { useLocale } from '../../../app/locale'
import { useDataStore } from '../use-data'

function NameForm(props: { label: string; value: string; onSave: (name: string) => void }) {
  const { t } = useLocale()
  const [name, setName] = useState(props.value)
  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (name.trim()) props.onSave(name.trim())
  }
  return (
    <form onSubmit={submit} className="flex items-center gap-2 p-1.5">
      <input
        aria-label={props.label}
        placeholder={props.label}
        value={name}
        maxLength={80}
        onChange={(event) => setName(event.target.value)}
        className="h-10 min-w-0 flex-1 rounded-xl bg-secondary px-3 outline-none"
      />
      <button type="submit" className="h-10 px-3 font-semibold text-accent">
        {t('common.save')}
      </button>
    </form>
  )
}

/** Các cách xem đã lưu. Bấm vào cách xem đang mở để đổi tên hoặc xóa. */
export function ViewTabs(props: { table: Table; view: View; onPick: (id: string) => void }) {
  const { t } = useLocale()
  const store = useDataStore()
  const { table, view, onPick } = props
  const editable = table.level === 'edit'
  const run = async (task: () => Promise<void>) => {
    try {
      await task()
      await store.refreshTable(table.id)
    } catch (error) {
      toast(describeError(t, error))
    }
  }
  const tab = (item: View) => (
    <button
      key={item.id}
      type="button"
      aria-current={item.id === view.id}
      onClick={item.id === view.id ? undefined : () => onPick(item.id)}
      className={cx(
        'flex h-10 shrink-0 items-center gap-2 rounded-xl px-3.5 text-[14px] font-semibold',
        item.id === view.id ? 'row-selected' : 'hover:bg-hover',
      )}
    >
      <Icon name="table" size={18} />
      <span className="max-w-48 truncate">{item.name}</span>
    </button>
  )
  return (
    <div className="flex min-w-0 items-center gap-1 overflow-x-auto">
      {table.views.map((item) =>
        item.id === view.id && editable ? (
          <PopupButton key={item.id} label={item.name} className="w-72" trigger={tab(item)}>
            {(close) => (
              <>
                <NameForm
                  label={t('data.viewName')}
                  value={item.name}
                  onSave={(name) => {
                    close()
                    void run(async () => void (await dataApi.updateView(item.id, { name })))
                  }}
                />
                {table.views.length > 1 && (
                  <PopupItem
                    danger
                    leading={<Icon name="trash" size={18} />}
                    onClick={() => {
                      close()
                      void run(async () => {
                        await dataApi.deleteView(item.id)
                        onPick(table.views.find(({ id }) => id !== item.id)?.id ?? '')
                      })
                    }}
                  >
                    {t('data.deleteView')}
                  </PopupItem>
                )}
              </>
            )}
          </PopupButton>
        ) : (
          tab(item)
        ),
      )}
      {editable && (
        <PopupButton
          label={t('data.newView')}
          className="w-72"
          trigger={
            <button
              type="button"
              aria-label={t('data.newView')}
              title={t('data.newView')}
              className="grid size-10 shrink-0 place-items-center rounded-full text-muted hover:bg-hover"
            >
              <Icon name="plus" size={18} />
            </button>
          }
        >
          {(close) => (
            <NameForm
              label={t('data.viewName')}
              value=""
              onSave={(name) => {
                close()
                void run(async () => {
                  const { config } = view
                  const created = await dataApi.createView(table.id, name, config)
                  await store.refreshTable(table.id)
                  onPick(created.id)
                })
              }}
            />
          )}
        </PopupButton>
      )}
    </div>
  )
}
