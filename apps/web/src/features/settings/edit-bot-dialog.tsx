import type { Agent, Emoji, Person } from '@simple/contracts'
import { REACTIONS } from '@simple/contracts/limits'
import { Button, Checkbox, Dialog, Select, Spinner, Switch, toast } from '@simple/ui-web'
import { type FormEvent, useEffect, useState } from 'react'
import { useLocale } from '../../app/locale'
import { api } from '../../lib/api'
import { describeError } from '../../lib/describe-error'
import { useTask } from '../../lib/use-task'
import { FormError } from '../auth/form-error'
import { PersonFace } from '../people/person-face'
import { Section } from '../room/section'
import { BotLookFields, trimmed } from './bot-look-fields'
import { BotTokenCard } from './bot-token'
import { ScreenField } from './screen-field'
import { SkillList } from './skill-list'
import { VoiceField } from './voice-field'

const BUSY_MODES = ['queue', 'steer', 'interrupt'] as const
const MEMORIES = ['thread', 'channel'] as const

/** Chọn những người được dùng một bot giới hạn. */
function AllowedPeople({
  value,
  onChange,
}: {
  value: string[]
  onChange: (value: string[]) => void
}) {
  const { t } = useLocale()
  const [people, setPeople] = useState<Person[]>()
  useEffect(() => {
    api.people().then(
      ({ items }) => setPeople(items),
      (error) => toast(describeError(t, error)),
    )
  }, [t])
  if (!people) return <Spinner />
  return (
    <fieldset className="max-h-64 overflow-y-auto rounded-2xl bg-row px-4 py-2">
      <legend className="sr-only">{t('bots.allowed')}</legend>
      {people.map(({ id, name }) => (
        <Checkbox
          key={id}
          checked={value.includes(id)}
          onChange={(checked) =>
            onChange(checked ? [...value, id] : value.filter((item) => item !== id))
          }
          label={
            <>
              <PersonFace id={id} name={name} size={30} />
              <span className="truncate">{name}</span>
            </>
          }
        />
      ))}
    </fieldset>
  )
}

/** Cảm xúc bot tự thả, hoặc không thả gì. */
function ReactionSelect(props: {
  label: string
  value: Emoji | null
  onChange: (value: Emoji | null) => void
}) {
  const { t } = useLocale()
  return (
    <Select
      label={props.label}
      options={[
        { value: 'none', label: t('bots.noReaction') },
        ...REACTIONS.map((value) => ({ value, label: `${value} ${t(`reaction.${value}`)}` })),
      ]}
      value={props.value ?? 'none'}
      onChange={(value) => props.onChange(REACTIONS.find((emoji) => emoji === value) ?? null)}
    />
  )
}

export function EditBotDialog({
  agent,
  onClose,
  onSaved,
}: {
  agent: Agent
  onClose: () => void
  onSaved: () => Promise<void>
}) {
  const { t } = useLocale()
  const [look, setLook] = useState(trimmed(agent))
  const [enabled, setEnabled] = useState(agent.enabled)
  const [access, setAccess] = useState(agent.access)
  const [approver, setApprover] = useState(agent.approver)
  const [reviewFiles, setReviewFiles] = useState(agent.reviewFiles)
  const [busyMode, setBusyMode] = useState(agent.busyMode)
  const [memory, setMemory] = useState(agent.memory)
  const [startReaction, setStartReaction] = useState(agent.startReaction)
  const [doneReaction, setDoneReaction] = useState(agent.doneReaction)
  const [userIds, setUserIds] = useState<string[]>()
  const [loadError, setLoadError] = useState<unknown>()
  const { busy, error, run } = useTask()

  useEffect(() => {
    api.agentUsers(agent.id).then((result) => setUserIds(result.userIds), setLoadError)
  }, [agent.id])

  const submit = (event: FormEvent) => {
    event.preventDefault()
    void run(async () => {
      await api.updateAgent(agent.id, {
        ...trimmed(look),
        enabled,
        access,
        approver,
        reviewFiles,
        busyMode,
        memory,
        startReaction,
        doneReaction,
        userIds,
      })
      await onSaved()
      toast(t('common.saved'))
      onClose()
    })
  }
  const problem = error ?? loadError
  return (
    <Dialog open onClose={onClose} title={agent.name} closeLabel={t('common.close')}>
      <form onSubmit={submit} className="flex flex-col gap-4">
        <BotLookFields value={look} onChange={setLook} />
        <Select
          label={t('bots.access')}
          hint={t('bots.accessHint')}
          options={[
            { value: 'everyone', label: t('bots.everyone') },
            { value: 'restricted', label: t('bots.restricted') },
          ]}
          value={access}
          onChange={setAccess}
        />
        {access === 'restricted' && userIds && (
          <AllowedPeople value={userIds} onChange={setUserIds} />
        )}
        <Select
          label={t('bots.approver')}
          hint={t(
            approver === 'managers' ? 'bots.approverManagersHint' : 'bots.approverRequesterHint',
          )}
          options={[
            { value: 'managers', label: t('bots.approverManagers') },
            { value: 'requester', label: t('bots.approverRequester') },
          ]}
          value={approver}
          onChange={setApprover}
        />
        <div>
          <Switch label={t('bots.reviewFiles')} checked={reviewFiles} onChange={setReviewFiles} />
          <p className="text-[13px] text-muted">{t('bots.reviewFilesHint')}</p>
        </div>
        <Select
          label={t('bots.busy')}
          hint={busyMode === 'queue' ? undefined : t('bots.busyHint')}
          options={BUSY_MODES.map((value) => ({ value, label: t(`bots.busy.${value}`) }))}
          value={busyMode}
          onChange={setBusyMode}
        />
        <Select
          label={t('bots.memory')}
          options={MEMORIES.map((value) => ({ value, label: t(`bots.memory.${value}`) }))}
          value={memory}
          onChange={setMemory}
        />
        <div className="grid gap-4 min-[600px]:grid-cols-2">
          <ReactionSelect
            label={t('bots.startReaction')}
            value={startReaction}
            onChange={setStartReaction}
          />
          <ReactionSelect
            label={t('bots.doneReaction')}
            value={doneReaction}
            onChange={setDoneReaction}
          />
          <p className="text-[13px] text-muted min-[600px]:col-span-2">{t('bots.reactionHint')}</p>
        </div>
        <Section title={t('bots.skills')} icon="connect">
          <SkillList agentId={agent.id} />
        </Section>
        <Section title={t('call.title')} icon="phone">
          <VoiceField agentId={agent.id} />
        </Section>
        <Section title={t('screen.title')} icon="screen">
          <ScreenField agentId={agent.id} />
        </Section>
        <Section title={t('token.title')} icon="key">
          <BotTokenCard agentId={agent.id} />
        </Section>
        <Switch label={t('bots.enabled')} checked={enabled} onChange={setEnabled} />
        <FormError message={problem ? describeError(t, problem) : undefined} />
        <Button type="submit" loading={busy} disabled={!userIds}>
          {t('common.save')}
        </Button>
      </form>
    </Dialog>
  )
}
