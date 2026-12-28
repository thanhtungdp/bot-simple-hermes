import { api, describeError } from '@simple/chat-core'
import type { Agent, AgentProfile, AgentServer } from '@simple/contracts'
import { Button, Dialog, Select, TextArea, toast } from '@simple/ui-web'
import { type FormEvent, useEffect, useState } from 'react'
import { useChat } from '../../app/chat-provider'
import { useLocale } from '../../app/locale'
import { useTask } from '../../lib/use-task'
import { FormError } from '../auth/form-error'
import { BotLookFields, NEW_LOOK, trimmed } from './bot-look-fields'

const DEFAULT_PROFILE = ''
/** Tên profile Hermes không có dấu +, nên không lẫn với profile có sẵn. */
const NEW_PROFILE = '+'

export function CreateBotDialog({
  servers,
  serverId: first = servers[0]?.id ?? '',
  onClose,
  onCreated,
}: {
  servers: AgentServer[]
  /** Chọn sẵn máy chủ này, ví dụ máy vừa nối. */
  serverId?: string
  onClose: () => void
  onCreated: (agent: Agent) => Promise<void>
}) {
  const { t } = useLocale()
  const [serverId, setServerId] = useState(first)
  const [profiles, setProfiles] = useState<AgentProfile[]>([])
  const [profile, setProfile] = useState<string>()
  const [instructions, setInstructions] = useState('')
  const agents = useChat((state) => state.agents)
  const [look, setLook] = useState(NEW_LOOK)
  const [profileError, setProfileError] = useState<unknown>()
  const { busy, error, run } = useTask()

  useEffect(() => {
    let current = true
    setProfile(undefined)
    setProfileError(undefined)
    api.profiles(serverId).then(
      ({ items }) => current && setProfiles(items),
      (failure) => current && setProfileError(failure),
    )
    return () => {
      current = false
    }
  }, [serverId])

  const makes = servers.find(({ id }) => id === serverId)?.kind === 'hermes'
  // Bot đầu tiên dùng bot mặc định của Hermes. Các bot sau có profile riêng để không chung trí nhớ.
  const defaultTaken = agents.some((agent) => agent.serverId === serverId && !agent.profile)
  const chosen = profile ?? (makes && defaultTaken ? NEW_PROFILE : DEFAULT_PROFILE)
  const isNew = chosen === NEW_PROFILE

  const submit = (event: FormEvent) => {
    event.preventDefault()
    void run(async () => {
      const agent = await api.createAgent({
        serverId,
        profile: isNew ? null : chosen || null,
        ...(isNew && { newProfile: { instructions: instructions.trim() } }),
        ...trimmed(look),
      })
      toast(t('bots.created', { name: agent.name }))
      await onCreated(agent)
    })
  }
  const problem = error ?? profileError
  return (
    <Dialog open onClose={onClose} title={t('bots.create')} closeLabel={t('common.close')}>
      <form onSubmit={submit} className="flex flex-col gap-4">
        <BotLookFields value={look} onChange={setLook} />
        {servers.length > 1 && (
          <Select
            label={t('bots.server')}
            options={servers.map((server) => ({ value: server.id, label: server.name }))}
            value={serverId}
            onChange={setServerId}
          />
        )}
        {(profiles.length > 1 || makes) && (
          <Select
            label={t('bots.profile')}
            hint={isNew ? t('bots.profileNewHint') : undefined}
            options={[
              ...(makes ? [{ value: NEW_PROFILE, label: t('bots.profileNew') }] : []),
              ...profiles.map((item) => ({
                value: item.id ?? DEFAULT_PROFILE,
                label: item.id === null ? t('bots.profileDefault') : item.name,
              })),
            ]}
            value={chosen}
            onChange={setProfile}
          />
        )}
        {isNew && (
          <TextArea
            label={t('bots.instructions')}
            placeholder={t('bots.instructionsExample')}
            maxLength={20_000}
            value={instructions}
            onChange={setInstructions}
          />
        )}
        <FormError message={problem ? describeError(t, problem) : undefined} />
        <Button type="submit" loading={busy}>
          {t('bots.create')}
        </Button>
      </form>
    </Dialog>
  )
}
