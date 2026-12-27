import { Button, Dialog, TextField } from '@simple/ui-web'
import { useState } from 'react'
import { useLocale } from '../../app/locale'

/** Hỏi một cái tên. */
export function NameDialog(props: {
  title: string
  value: string
  onSave: (name: string) => void
  onClose: () => void
}) {
  const { t } = useLocale()
  const [name, setName] = useState(props.value)
  return (
    <Dialog open title={props.title} onClose={props.onClose} closeLabel={t('common.close')}>
      <form
        className="flex flex-col gap-5"
        onSubmit={(event) => {
          event.preventDefault()
          props.onSave(name)
          props.onClose()
        }}
      >
        <TextField
          label={t('chart.name')}
          value={name}
          onChange={setName}
          maxLength={60}
          autoFocus
        />
        <Button type="submit" disabled={!name.trim()} className="self-start">
          {t('common.save')}
        </Button>
      </form>
    </Dialog>
  )
}
