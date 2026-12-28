import { previewOf } from '@simple/i18n'
import { useAct } from '../../lib/act'
import { useGo } from '../../lib/go'
import { useChat, useEngine } from '../../state/chat'
import { useLocale } from '../../state/locale'
import { BotFace, PersonFace } from '../../ui/faces'
import { SimpleRow } from './simple-row'
import type { ListRow } from './use-rows'

export type FoundRow = Exclude<ListRow, { type: 'room' }>

/** Bot chưa nhắn, người hoặc tin tìm được. */
export function Found({ row }: { row: FoundRow }) {
  const { t } = useLocale()
  const engine = useEngine()
  const go = useGo()
  const act = useAct()
  const roomTitle = useChat((state) =>
    row.type === 'message'
      ? state.conversations.find(({ id }) => id === row.message.conversationId)?.title
      : undefined,
  )
  if (row.type === 'agent') {
    const { id, name, role, color, shape, avatar } = row.agent
    return (
      <SimpleRow
        face={<BotFace color={color} shape={shape} avatar={avatar} mood="sleep" size={50} />}
        title={name}
        detail={role}
        onPress={() => act(async () => go.chat({ conversationId: await engine.openAgent(id) }))}
      />
    )
  }
  if (row.type === 'person') {
    const { id, name, title } = row.person
    return (
      <SimpleRow
        face={<PersonFace id={id} name={name} size={50} />}
        title={name}
        detail={title || t('person.direct')}
        onPress={() => act(async () => go.chat({ conversationId: await engine.openPerson(id) }))}
      />
    )
  }
  const { message } = row
  const { sender } = message
  return (
    <SimpleRow
      face={
        <PersonFace id={sender.kind === 'user' ? sender.id : null} name={sender.name} size={40} />
      }
      title={`${sender.name} · ${roomTitle ?? ''}`}
      detail={previewOf(message, t)}
      onPress={() => go.message(message, message.seq)}
    />
  )
}
