import type { Person } from '@simple/contracts'
import { searchKey } from '@simple/i18n'
import { Checkbox, Spinner, TextField, toast } from '@simple/ui-web'
import { useEffect, useState } from 'react'
import { useLocale } from '../../app/locale'
import { api } from '../../lib/api'
import { describeError } from '../../lib/describe-error'
import { PersonFace } from '../people/person-face'

/** Tích chọn nhiều người trong danh bạ. Người đã chọn lúc mở đứng trên cùng. */
export function PeoplePicker({
  label,
  value,
  onChange,
}: {
  label: string
  value: string[]
  onChange: (value: string[]) => void
}) {
  const { t } = useLocale()
  const [people, setPeople] = useState<Person[]>()
  const [first] = useState(() => new Set(value))
  const [find, setFind] = useState('')
  useEffect(() => {
    api.people().then(
      ({ items }) => setPeople(items),
      (error) => toast(describeError(t, error)),
    )
  }, [t])
  if (!people) return <Spinner />
  const chosen = new Set(value)
  const key = searchKey(find.trim())
  const rows = people
    .filter(({ name }) => searchKey(name).includes(key))
    .toSorted((a, b) => Number(first.has(b.id)) - Number(first.has(a.id)))
  return (
    <div className="flex flex-col gap-2">
      <TextField
        label={`${label} (${value.length})`}
        placeholder={t('groups.findPeople')}
        value={find}
        onChange={setFind}
        onKeyDown={(event) => event.key === 'Enter' && event.preventDefault()}
      />
      <fieldset className="max-h-64 overflow-y-auto rounded-2xl bg-row px-4 py-2">
        <legend className="sr-only">{label}</legend>
        {rows.length === 0 && <p className="py-2 text-muted">{t('accounts.none')}</p>}
        {rows.map(({ id, name }) => (
          <Checkbox
            key={id}
            checked={chosen.has(id)}
            onChange={(on) => onChange(on ? [...value, id] : value.filter((item) => item !== id))}
            label={
              <>
                <PersonFace id={id} name={name} size={30} />
                <span className="truncate">{name}</span>
              </>
            }
          />
        ))}
      </fieldset>
    </div>
  )
}
