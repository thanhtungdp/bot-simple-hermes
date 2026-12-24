import { BOT_COLORS } from '@simple/brand'
import type { Agent, AgentProfile, AgentServer, BotShape } from '@simple/contracts'
import { BotFace, Button, Dialog, RadioCards, Select, TextField, toast } from '@simple/ui-web'
import { type FormEvent, useEffect, useState } from 'react'
import { useLocale } from '../../app/locale'
import { api } from '../../lib/api'
import { describeError } from '../../lib/describe-error'
import { useTask } from '../../lib/use-task'
import { FormError } from '../auth/form-error'

const SHAPES = [
  { value: 'round', key: 'bots.shapeRound' },
  { value: 'square', key: 'bots.shapeSquare' },
  { value: 'hex', key: 'bots.shapeHex' },
] as const
const DEFAULT_PROFILE = ''

export function CreateBotDialog({
  servers,
  onClose,
  onCreated,
}: {
  servers: AgentServer[]
  onClose: () => void
  onCreated: (agent: Agent) => Promise<void>
}) {
  const { t } = useLocale()
  const [serverId, setServerId] = useState(servers[0]?.id ?? '')
  const [profiles, setProfiles] = useState<AgentProfile[]>([])
  const [profile, setProfile] = useState(DEFAULT_PROFILE)
  const [name, setName] = useState('')
  const [role, setRole] = useState('')
  const [color, setColor] = useState<string>(BOT_COLORS[0])
  const [shape, setShape] = useState<BotShape>('round')
  const [profileError, setProfileError] = useState<unknown>()
  const { busy, error, run } = useTask()

  useEffect(() => {
    let current = true
    setProfile(DEFAULT_PROFILE)
    setProfileError(undefined)
    api.profiles(serverId).then(
      ({ items }) => current && setProfiles(items),
      (failure) => current && setProfileError(failure),
    )
    return () => {
      current = false
    }
  }, [serverId])

  const submit = (event: FormEvent) => {
    event.preventDefault()
    void run(async () => {
      const agent = await api.createAgent({
        serverId,
        profile: profile || null,
        name: name.trim(),
        role: role.trim(),
        color,
        shape,
      })
      toast(t('bots.created', { name: agent.name }))
      await onCreated(agent)
    })
  }
  const problem = error ?? profileError
  return (
    <Dialog open onClose={onClose} title={t('bots.create')} closeLabel={t('common.close')}>
      <form onSubmit={submit} className="flex flex-col gap-4">
        <div className="flex justify-center py-1">
          <BotFace color={color} shape={shape} size={88} />
        </div>
        <TextField label={t('bots.name')} required maxLength={60} value={name} onChange={setName} />
        <TextField
          label={t('bots.role')}
          placeholder={t('bots.roleExample')}
          maxLength={120}
          value={role}
          onChange={setRole}
        />
        {servers.length > 1 && (
          <Select
            label={t('bots.server')}
            options={servers.map((server) => ({ value: server.id, label: server.name }))}
            value={serverId}
            onChange={setServerId}
          />
        )}
        {profiles.length > 1 && (
          <Select
            label={t('bots.profile')}
            options={profiles.map((item) => ({
              value: item.id ?? DEFAULT_PROFILE,
              label: item.id === null ? t('bots.profileDefault') : item.name,
            }))}
            value={profile}
            onChange={setProfile}
          />
        )}
        <RadioCards
          label={t('bots.shape')}
          options={SHAPES.map(({ value, key }) => ({
            value,
            label: t(key),
            preview: <BotFace color={color} shape={value} size={40} />,
          }))}
          value={shape}
          onChange={setShape}
        />
        <RadioCards
          label={t('bots.color')}
          hideLabels
          options={BOT_COLORS.map((value) => ({
            value: value as string,
            label: value,
            preview: <span className="size-8 rounded-full" style={{ background: value }} />,
          }))}
          value={color}
          onChange={setColor}
        />
        <FormError message={problem ? describeError(t, problem) : undefined} />
        <Button type="submit" loading={busy}>
          {t('bots.create')}
        </Button>
      </form>
    </Dialog>
  )
}
