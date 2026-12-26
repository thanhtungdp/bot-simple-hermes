import { dataApi, describeError } from '@simple/chat-core'
import type { Automation, AutomationAction, Table } from '@simple/contracts'
import { Button, Dialog, Icon, PopupButton, PopupItem, TextField, toast } from '@simple/ui-web'
import { type FormEvent, useState } from 'react'
import { useLocale } from '../../../app/locale'
import { useMe } from '../../../app/session'
import { useTask } from '../../../lib/use-task'
import { FilterRows } from '../toolbar/filter-rows'
import { ActionEditor } from './action-editor'
import { ACTION_ICONS, actionLabel, canSave, type Draft, freshAction } from './draft'
import { RunList } from './run-list'
import { TriggerEditor } from './trigger-editor'
import type { Places } from './use-places'

const MAX_ACTIONS = 5

export function AutomationForm(props: {
  table: Table
  places: Places
  start: Draft
  ownerName: string | null
  onSaved: (automation: Automation) => void
  onDeleted: () => void
}) {
  const { t } = useLocale()
  const { table, places, start } = props
  const sendsOut = useMe().permissions.includes('webhooks.manage')
  const [draft, setDraft] = useState(start)
  const [asking, setAsking] = useState(false)
  const [tests, setTests] = useState(0)
  const { busy, error, run } = useTask()
  const { id, name, trigger, filter, actions } = draft
  const change = (part: Partial<Draft>) => setDraft({ ...draft, ...part })
  const dirty = !id || JSON.stringify(draft) !== JSON.stringify(start)
  const kinds = (['message', 'bot', 'webhook'] as const).filter(
    (type) => type !== 'webhook' || sendsOut,
  )
  const addAction = (type: AutomationAction['type']) => {
    const fresh = freshAction(type)
    if (fresh.type === 'message') fresh.conversationId = places.channels[0]?.value ?? ''
    if (fresh.type === 'bot') fresh.agentId = places.bots[0]?.value ?? ''
    change({ actions: [...actions, fresh] })
  }
  const save = (event: FormEvent) => {
    event.preventDefault()
    void run(async () => {
      const body = { name: name.trim(), trigger, filter, actions }
      const saved = id
        ? await dataApi.updateAutomation(id, body)
        : await dataApi.createAutomation(table.id, body)
      toast(t('automation.saved'))
      props.onSaved(saved)
    })
  }
  return (
    <form onSubmit={save} className="flex flex-col gap-5">
      <TextField
        label={t('automation.name')}
        value={name}
        onChange={(next) => change({ name: next })}
        maxLength={80}
      />
      <TriggerEditor
        trigger={trigger}
        fields={table.fields}
        onChange={(next) => change({ trigger: next })}
      />
      <section>
        <h3 className="mb-1.5 text-sm font-semibold">{t('automation.only')}</h3>
        <FilterRows
          fields={table.fields}
          filter={filter}
          onChange={(next) => change({ filter: next })}
          empty={t('automation.everyRow')}
        />
      </section>
      <section className="flex flex-col gap-3">
        <h3 className="text-sm font-semibold">{t('automation.do')}</h3>
        {actions.map((action, index) => (
          <ActionEditor
            key={`${index}-${action.type}`}
            action={action}
            fields={table.fields}
            places={places}
            onChange={(next) =>
              change({ actions: actions.map((item, at) => (at === index ? next : item)) })
            }
            onRemove={
              actions.length > 1
                ? () => change({ actions: actions.filter((_, at) => at !== index) })
                : undefined
            }
          />
        ))}
        {actions.length < MAX_ACTIONS && (
          <PopupButton
            label={t('automation.addAction')}
            className="w-64"
            trigger={
              <Button variant="secondary" icon="plus" className="self-start">
                {t('automation.addAction')}
              </Button>
            }
          >
            {(close) =>
              kinds.map((type) => (
                <PopupItem
                  key={type}
                  leading={<Icon name={ACTION_ICONS[type]} size={20} />}
                  onClick={() => {
                    close()
                    addAction(type)
                  }}
                >
                  {t(actionLabel(type))}
                </PopupItem>
              ))
            }
          </PopupButton>
        )}
      </section>
      {error !== undefined && <p className="text-danger">{describeError(t, error)}</p>}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" loading={busy} disabled={!dirty || !canSave(draft)}>
          {t('common.save')}
        </Button>
        {id && (
          <Button
            variant="secondary"
            disabled={dirty || busy}
            onClick={() =>
              void run(async () => {
                await dataApi.testAutomation(id)
                toast(t('automation.testing'))
                setTests(tests + 1)
              })
            }
          >
            {t('automation.test')}
          </Button>
        )}
      </div>
      {id && (
        <>
          <p className="-mt-2 text-[13px] text-muted">
            {t('automation.testHint')}
            {props.ownerName && ` ${t('automation.owner', { name: props.ownerName })}.`}
          </p>
          <RunList id={id} stamp={tests} />
          <Button
            variant="quiet"
            className="self-start text-danger"
            onClick={() => setAsking(true)}
          >
            {t('automation.delete')}
          </Button>
          <Dialog
            open={asking}
            title={t('automation.delete')}
            onClose={() => setAsking(false)}
            closeLabel={t('common.close')}
          >
            <p className="mb-5">{t('automation.deleteAsk', { name: start.name })}</p>
            <Button
              variant="danger"
              loading={busy}
              onClick={() =>
                void run(async () => {
                  await dataApi.deleteAutomation(id)
                  props.onDeleted()
                })
              }
            >
              {t('automation.delete')}
            </Button>
          </Dialog>
        </>
      )}
    </form>
  )
}
