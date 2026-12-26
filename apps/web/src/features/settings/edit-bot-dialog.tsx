import { api, describeError } from '@simple/chat-core'
import type { Agent, Emoji } from '@simple/contracts'
import { REACTIONS } from '@simple/contracts/limits'
import { BotFace, Button, Dialog, Select, Switch, toast } from '@simple/ui-web'
import { type FormEvent, useEffect, useState } from 'react'
import { useLocale } from '../../app/locale'
import { useTask } from '../../lib/use-task'
import { PeoplePicker } from '../accounts/people-picker'
import { FormError } from '../auth/form-error'
import { Section } from '../room/section'
import { BotUsageView } from '../usage/bot-usage'
import { BotLookFields, trimmed } from './bot-look-fields'
import { BotTokenCard } from './bot-token'
import { DataToolsCard } from './data-tools'
import { ImageField } from './image-field'
import { InstructionsField } from './instructions-field'
import { ModelField } from './model-field'
import { ScreenField } from './screen-field'
import { SkillList } from './skill-list'
import { VoiceField } from './voice-field'

const AVATAR_PX = 512
const BUSY_MODES = ['queue', 'steer', 'interrupt'] as const
const MEMORIES = ['thread', 'channel'] as const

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
  const [avatar, setAvatar] = useState(agent.avatar)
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
        <ImageField
          label={t('bots.photo')}
          hint={t('bots.photoHint')}
          maxPx={AVATAR_PX}
          hasImage={Boolean(avatar)}
          onSave={async (image) => {
            const saved = await api.updateAgent(agent.id, { avatar: image })
            setAvatar(saved.avatar)
            await onSaved()
          }}
          preview={<BotFace color={look.color} shape={look.shape} avatar={avatar} size={72} />}
        />
        <BotLookFields value={look} avatar={avatar} onChange={setLook} />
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
          <PeoplePicker label={t('bots.allowed')} value={userIds} onChange={setUserIds} />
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
        <Section title={t('model.title')} icon="server">
          <ModelField agent={agent} />
        </Section>
        <Section title={t('bots.instructions')} icon="text">
          <InstructionsField agentId={agent.id} />
        </Section>
        <Section title={t('bots.skills')} icon="connect">
          <SkillList agentId={agent.id} />
        </Section>
        <Section title={t('call.title')} icon="phone">
          <VoiceField agentId={agent.id} />
        </Section>
        <Section title={t('screen.title')} icon="screen">
          <ScreenField agentId={agent.id} />
        </Section>
        <Section title={t('dataTools.title')} icon="table">
          <DataToolsCard agentId={agent.id} />
        </Section>
        <Section title={t('token.title')} icon="key">
          <BotTokenCard agentId={agent.id} />
        </Section>
        <Section title={t('usage.title')} icon="poll">
          <BotUsageView agentId={agent.id} />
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
