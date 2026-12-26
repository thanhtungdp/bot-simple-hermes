import { blankForm, describeError, formApi, formFields } from '@simple/chat-core'
import type { Form, NewForm, Table } from '@simple/contracts'
import { Button, IconButton, Spinner, Switch, toast } from '@simple/ui-web'
import { useEffect, useState } from 'react'
import { useLocale } from '../../../app/locale'
import { copyText } from '../../../lib/copy'
import { Panel } from '../panels/panel'
import { FormEditor } from './form-editor'

function Item(props: { form: Form; onOpen: () => void; onChanged: (form: Form) => void }) {
  const { t } = useLocale()
  const { form, onOpen, onChanged } = props
  const toggle = async (enabled: boolean) => {
    onChanged({ ...form, enabled })
    try {
      onChanged(await formApi.update(form.id, { enabled }))
    } catch (error) {
      onChanged(form)
      toast(describeError(t, error))
    }
  }
  const label = t('form.enabled', { name: form.title })
  return (
    <li className="flex items-center gap-1 rounded-2xl border-[1.5px] border-line py-2 pr-3.5 pl-4">
      <button type="button" onClick={onOpen} className="min-h-12 min-w-0 flex-1 text-left">
        <span className="block truncate font-semibold">{form.title}</span>
        <span className="block text-[14px] text-muted">
          {form.enabled ? t('form.count', { count: String(form.submissions) }) : t('form.closed')}
        </span>
      </button>
      {form.enabled && (
        <IconButton
          icon="copy"
          label={t('form.copy')}
          onClick={() => copyText(t, form.url, t('form.copied'))}
          className="text-muted"
        />
      )}
      <span title={label}>
        <Switch
          label={<span className="sr-only">{label}</span>}
          checked={form.enabled}
          onChange={(on) => void toggle(on)}
        />
      </span>
    </li>
  )
}

/** Các biểu mẫu công khai của bảng: ai có đường dẫn thì điền được một dòng mới. */
export function FormsPanel(props: { table: Table; onNotify: () => void; onClose: () => void }) {
  const { t } = useLocale()
  const { table, onNotify, onClose } = props
  const [items, setItems] = useState<Form[]>()
  const [error, setError] = useState<unknown>()
  const [draft, setDraft] = useState<NewForm>()
  const [openId, setOpenId] = useState<string>()
  useEffect(() => {
    formApi.list(table.id).then((found) => setItems(found.items), setError)
  }, [table.id])

  const put = (form: Form) =>
    setItems((now = []) =>
      now.some(({ id }) => id === form.id)
        ? now.map((old) => (old.id === form.id ? form : old))
        : [...now, form],
    )
  const back = () => {
    setDraft(undefined)
    setOpenId(undefined)
  }
  const opened = items?.find(({ id }) => id === openId)
  const start = opened ?? draft
  const usable = formFields(table.fields).length > 0
  return (
    <Panel
      title={t(opened ? 'form.edit' : draft ? 'form.new' : 'form.title')}
      onClose={onClose}
      actions={
        start && (
          <IconButton
            icon="back"
            label={t('form.back')}
            onClick={back}
            className="order-first text-muted"
          />
        )
      }
    >
      {error !== undefined && <p className="text-danger">{describeError(t, error)}</p>}
      {!items && error === undefined && <Spinner />}
      {items && start && (
        <FormEditor
          key={openId ?? 'new'}
          table={table}
          start={start}
          saved={opened}
          onSaved={(form) => {
            put(form)
            setDraft(undefined)
            setOpenId(form.id)
          }}
          onDeleted={() => {
            setItems(items.filter(({ id }) => id !== openId))
            back()
          }}
          onNotify={onNotify}
        />
      )}
      {items && !start && (
        <>
          {items.length > 0 ? (
            <ul className="flex flex-col gap-3">
              {items.map((form) => (
                <Item key={form.id} form={form} onOpen={() => setOpenId(form.id)} onChanged={put} />
              ))}
            </ul>
          ) : (
            <p className="text-muted">{t(usable ? 'form.lead' : 'form.noFields')}</p>
          )}
          {usable && (
            <Button icon="plus" className="self-start" onClick={() => setDraft(blankForm(table))}>
              {t('form.new')}
            </Button>
          )}
        </>
      )}
    </Panel>
  )
}
