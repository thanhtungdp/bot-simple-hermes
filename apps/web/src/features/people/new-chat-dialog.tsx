import { searchKey } from '@simple/i18n'
import { Button, Dialog, TextField } from '@simple/ui-web'
import { useState } from 'react'
import { useChat } from '../../app/chat-provider'
import { useLocale } from '../../app/locale'
import { useMe } from '../../app/session'
import { PersonRow } from './person-row'

const SEARCH_FROM = 8

/** Chọn một người để nhắn riêng, hoặc chuyển sang tạo kênh nhóm. */
export function NewChatDialog(props: {
  onClose: () => void
  onCreateChannel: (() => void) | undefined
}) {
  const { t } = useLocale()
  const me = useMe()
  const people = useChat((state) => state.people)
  const [search, setSearch] = useState('')
  const others = Object.values(people).filter(({ id }) => id !== me.id)
  const key = searchKey(search.trim())
  const shown = others.filter(({ name, title }) => searchKey(`${name} ${title}`).includes(key))
  return (
    <Dialog open onClose={props.onClose} title={t('chat.new')} closeLabel={t('common.close')}>
      <div className="flex flex-col gap-4">
        {props.onCreateChannel && (
          <Button variant="secondary" icon="users" onClick={props.onCreateChannel}>
            {t('channel.create')}
          </Button>
        )}
        {others.length > SEARCH_FROM && (
          <TextField type="search" label={t('channel.find')} value={search} onChange={setSearch} />
        )}
        <div className="-mx-2">
          {shown.map((person) => (
            <PersonRow key={person.id} person={person} onOpened={props.onClose} />
          ))}
          {shown.length === 0 && <p className="px-2 text-muted">{t('chat.noResult')}</p>}
        </div>
      </div>
    </Dialog>
  )
}
