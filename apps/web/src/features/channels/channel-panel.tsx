import type { Conversation } from '@simple/contracts'
import { BotFace, Button, IconButton, Spinner, toast } from '@simple/ui-web'
import { type ReactNode, useState } from 'react'
import { useNavigate } from 'react-router'
import { useChat } from '../../app/chat-provider'
import { useLocale } from '../../app/locale'
import { useMe } from '../../app/session'
import { api, type MemberChange } from '../../lib/api'
import { canManageChannel } from '../../lib/can-manage'
import { describeError } from '../../lib/describe-error'
import { useTask } from '../../lib/use-task'
import { ConversationFace } from '../chat/conversation-face'
import { PersonFace } from '../people/person-face'
import { useOpenPerson } from '../people/use-open-person'
import { QuickActions } from '../room/quick-actions'
import { RoomSections } from '../room/room-sections'
import { Section } from '../room/section'
import { TopicSwitch } from '../topics/topic-section'
import { AddToChannelDialog, RenameChannelDialog } from './edit-channel-dialogs'

function Row(props: {
  face: ReactNode
  name: string
  detail?: string
  /** Bấm vào tên để nhắn riêng. */
  onOpen?: (() => void) | undefined
  onRemove: (() => void) | undefined
}) {
  const { t } = useLocale()
  return (
    <li className="flex min-h-13 items-center gap-3 rounded-2xl pl-2 hover:bg-hover">
      {props.face}
      {props.onOpen ? (
        <button
          type="button"
          title={t('person.message', { name: props.name })}
          onClick={props.onOpen}
          className="min-h-11 min-w-0 flex-1 truncate text-left font-semibold"
        >
          {props.name}
        </button>
      ) : (
        <span className="min-w-0 flex-1">
          <span className="block truncate font-semibold">{props.name}</span>
          {props.detail && (
            <span className="block truncate text-sm text-muted">{props.detail}</span>
          )}
        </span>
      )}
      {props.onRemove && (
        <IconButton
          icon="close"
          label={t('channel.remove', { name: props.name })}
          className="text-muted"
          onClick={props.onRemove}
        />
      )}
    </li>
  )
}

export function ChannelPanel({
  conversation,
  onClose,
}: {
  conversation: Conversation
  onClose: () => void
}) {
  const { t } = useLocale()
  const me = useMe()
  const navigate = useNavigate()
  const { id, title, agents } = conversation
  const members = useChat((state) => state.members[id])
  const [open, setOpen] = useState<'add' | 'rename' | 'leave'>()
  const openPerson = useOpenPerson()
  const { busy, run } = useTask()
  const canManage = canManageChannel(me, conversation)

  const change = (next: MemberChange, after?: () => void) =>
    run(async () => {
      try {
        await api.changeMembers(id, next)
        after?.()
      } catch (error) {
        toast(describeError(t, error))
      }
    })
  const close = () => setOpen(undefined)
  return (
    <aside
      aria-label={t('channel.info')}
      className="pane flex h-full w-full flex-col overflow-hidden border-line sm:border-l"
    >
      <header className="flex h-16 shrink-0 items-center justify-between pr-2 pl-5">
        <h2 className="font-bold">{t('channel.info')}</h2>
        <IconButton icon="close" label={t('common.close')} onClick={onClose} />
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-6">
        <div className="flex flex-col items-center gap-2 py-4 text-center">
          <ConversationFace conversation={conversation} size={80} />
          <p className="flex items-center gap-1 text-lg font-bold">
            {title}
            {canManage && (
              <IconButton
                icon="pencil"
                label={t('channel.rename')}
                onClick={() => setOpen('rename')}
              />
            )}
          </p>
          <Button icon="plus" variant="secondary" onClick={() => setOpen('add')}>
            {t('channel.add')}
          </Button>
        </div>
        <QuickActions conversation={conversation} />
        <TopicSwitch conversation={conversation} />
        <Section
          title={t('channel.members')}
          icon="users"
          count={conversation.memberCount + agents.length}
          startOpen
        >
          {agents.length === 0 && <p className="mb-1 text-sm text-muted">{t('channel.noBots')}</p>}
          <ul className="-mx-2">
            {agents.map((agent) => (
              <Row
                key={agent.id}
                face={<BotFace color={agent.color} shape={agent.shape} size={36} />}
                name={agent.name}
                detail={agent.role}
                onRemove={canManage ? () => void change({ removeAgents: [agent.id] }) : undefined}
              />
            ))}
          </ul>
          {!members && <Spinner />}
          <ul className="-mx-2">
            {members?.map((person) => (
              <Row
                key={person.id}
                face={<PersonFace id={person.id} name={person.name} size={36} />}
                onOpen={person.id === me.id ? undefined : () => void openPerson(person.id)}
                name={person.id === me.id ? `${person.name} (${t('chat.you')})` : person.name}
                onRemove={
                  canManage && person.id !== me.id
                    ? () => void change({ removeUsers: [person.id] })
                    : undefined
                }
              />
            ))}
          </ul>
        </Section>
        <RoomSections conversation={conversation} />
        <div className="border-t border-line px-2 pt-4">
          {open === 'leave' ? (
            <div className="flex flex-col gap-3 rounded-2xl bg-danger-soft p-4">
              <p>{t('channel.leaveConfirm')}</p>
              <div className="flex flex-wrap gap-2">
                <Button
                  variant="danger"
                  loading={busy}
                  onClick={() => change({ removeUsers: [me.id] }, () => navigate('/'))}
                >
                  {t('channel.leave')}
                </Button>
                <Button variant="quiet" onClick={close}>
                  {t('common.cancel')}
                </Button>
              </div>
            </div>
          ) : (
            <Button
              variant="quiet"
              icon="signOut"
              className="text-danger"
              onClick={() => setOpen('leave')}
            >
              {t('channel.leave')}
            </Button>
          )}
        </div>
      </div>
      {open === 'add' && (
        <AddToChannelDialog
          conversation={conversation}
          present={new Set([...agents, ...(members ?? [])].map((item) => item.id))}
          onClose={close}
        />
      )}
      {open === 'rename' && <RenameChannelDialog conversation={conversation} onClose={close} />}
    </aside>
  )
}
