import { dataApi, describeError } from '@simple/chat-core'
import type { Automation, Table } from '@simple/contracts'
import { Button, Icon, IconButton, Spinner, Switch, toast } from '@simple/ui-web'
import { useCallback, useEffect, useState } from 'react'
import { useLocale } from '../../../app/locale'
import { Panel } from '../panels/panel'
import { AutomationForm } from './automation-form'
import { type Draft, describe, freshAction, NO_FILTER, recipesFor, toDraft } from './draft'
import { RunLine } from './run-list'
import { type Places, usePlaces } from './use-places'

function Starters(props: { table: Table; places: Places; onPick: (draft: Draft) => void }) {
  const { t } = useLocale()
  const { table, places, onPick } = props
  const conversationId = places.channels[0]?.value ?? ''
  const agentId = places.bots[0]?.value ?? ''
  const blank: Draft = {
    name: '',
    trigger: { type: 'created' },
    filter: NO_FILTER,
    actions: [{ ...freshAction('message'), conversationId } as Draft['actions'][number]],
  }
  const starters = [
    ...recipesFor(table, t, { conversationId, agentId }),
    { icon: 'tune' as const, draft: blank },
  ]
  return (
    <section>
      <h3 className="mb-2 font-semibold">{t('automation.suggest')}</h3>
      <div className="flex flex-col gap-2">
        {starters.map(({ icon, draft }) => (
          <button
            key={draft.name}
            type="button"
            onClick={() => onPick(draft)}
            className="flex min-h-13 items-center gap-3 rounded-2xl border-[1.5px] border-line px-4 py-2 text-left font-semibold hover:bg-hover"
          >
            <span className="text-accent">
              <Icon name={icon} size={20} />
            </span>
            {draft.name || t('automation.blank')}
          </button>
        ))}
      </div>
    </section>
  )
}

function Item(props: {
  table: Table
  item: Automation
  onOpen: () => void
  onChanged: (item: Automation) => void
}) {
  const { t } = useLocale()
  const { table, item, onOpen, onChanged } = props
  const toggle = async (enabled: boolean) => {
    onChanged({ ...item, enabled })
    try {
      onChanged(await dataApi.updateAutomation(item.id, { enabled }))
    } catch (error) {
      onChanged(item)
      toast(describeError(t, error))
    }
  }
  return (
    <li className="flex items-start gap-3 rounded-2xl border-[1.5px] border-line p-4">
      <button type="button" onClick={onOpen} className="min-w-0 flex-1 text-left">
        <span className="block font-semibold">{item.name}</span>
        <span className="mb-1 block text-[14px] text-muted">{describe(t, table, item)}</span>
        {item.lastRun && <RunLine run={item.lastRun} />}
      </button>
      <span title={t('automation.enabled', { name: item.name })} className="-my-2">
        <Switch
          label={<span className="sr-only">{t('automation.enabled', { name: item.name })}</span>}
          checked={item.enabled}
          onChange={(on) => void toggle(on)}
        />
      </span>
    </li>
  )
}

/** Khi dòng đổi hoặc tới ngày thì nhắn nhóm, giao việc cho bot hoặc gọi webhook. */
export function AutomationsPanel({ table, onClose }: { table: Table; onClose: () => void }) {
  const { t } = useLocale()
  const places = usePlaces(table.baseId)
  const [items, setItems] = useState<Automation[]>()
  const [error, setError] = useState<unknown>()
  const [draft, setDraft] = useState<Draft>()
  const [adding, setAdding] = useState(false)
  const load = useCallback(
    () => dataApi.automations(table.id).then((found) => setItems(found.items), setError),
    [table.id],
  )
  useEffect(() => void load(), [load])
  const put = (item: Automation) =>
    setItems((now) => now?.map((old) => (old.id === item.id ? item : old)))
  const back = () => {
    setDraft(undefined)
    setAdding(false)
    void load()
  }
  const opened = items?.find(({ id }) => id === draft?.id)
  return (
    <Panel
      title={t('automation.title')}
      onClose={onClose}
      actions={
        (draft || (adding && items?.length)) && (
          <IconButton
            icon="back"
            label={t('automation.back')}
            onClick={back}
            className="order-first text-muted"
          />
        )
      }
    >
      {error !== undefined && <p className="text-danger">{describeError(t, error)}</p>}
      {!items && error === undefined && <Spinner />}
      {items && draft && (
        <AutomationForm
          key={draft.id ? JSON.stringify(draft) : 'new'}
          table={table}
          places={places}
          start={draft}
          ownerName={opened?.ownerName ?? null}
          onSaved={(saved) => {
            setDraft(toDraft(saved))
            void load()
          }}
          onDeleted={back}
        />
      )}
      {items && !draft && (adding || items.length === 0) && (
        <Starters table={table} places={places} onPick={setDraft} />
      )}
      {items && !draft && !adding && items.length > 0 && (
        <>
          <ul className="flex flex-col gap-3">
            {items.map((item) => (
              <Item
                key={item.id}
                table={table}
                item={item}
                onOpen={() => setDraft(toDraft(item))}
                onChanged={put}
              />
            ))}
          </ul>
          <Button
            variant="secondary"
            icon="plus"
            className="self-start"
            onClick={() => setAdding(true)}
          >
            {t('automation.add')}
          </Button>
        </>
      )}
    </Panel>
  )
}
