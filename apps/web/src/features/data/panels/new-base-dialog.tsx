import { dataApi, describeError } from '@simple/chat-core'
import { Button, Dialog, TextField } from '@simple/ui-web'
import { type FormEvent, useState } from 'react'
import { useLocale } from '../../../app/locale'
import { useTask } from '../../../lib/use-task'
import { useDataStore } from '../use-data'

export function NewBaseDialog(props: { onClose: () => void; onCreated: (id: string) => void }) {
  const { t } = useLocale()
  const store = useDataStore()
  const [name, setName] = useState('')
  const { busy, error, run } = useTask()
  const submit = (event: FormEvent) => {
    event.preventDefault()
    void run(async () => {
      const base = await dataApi.createBase(name.trim())
      await store.refreshBases()
      props.onCreated(base.id)
    })
  }
  return (
    <Dialog open title={t('data.newBase')} onClose={props.onClose} closeLabel={t('common.close')}>
      <form onSubmit={submit} className="flex flex-col gap-5">
        <TextField
          label={t('data.baseName')}
          placeholder={t('data.baseExample')}
          hint={t('data.newBaseHint')}
          value={name}
          onChange={setName}
          maxLength={80}
          required
          autoFocus
          error={error ? describeError(t, error) : undefined}
        />
        <Button type="submit" loading={busy} className="self-start">
          {t('data.newBase')}
        </Button>
      </form>
    </Dialog>
  )
}
