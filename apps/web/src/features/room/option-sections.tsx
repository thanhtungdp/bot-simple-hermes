import type { Conversation } from '@simple/contracts'
import { MESSAGE_TTLS } from '@simple/contracts/limits'
import { Select, Switch, toast } from '@simple/ui-web'
import { useChat, useEngine } from '../../app/chat-provider'
import { useLocale } from '../../app/locale'
import { useMe } from '../../app/session'
import { api } from '../../lib/api'
import { canManageChannel } from '../../lib/can-manage'
import { describeError } from '../../lib/describe-error'
import { Section } from './section'

const DAY = 24

/** Dịch tin nhận được, và tin tự xóa. */
export function OptionSections({ conversation }: { conversation: Conversation }) {
  const { t } = useLocale()
  const engine = useEngine()
  const me = useMe()
  const { id, ttlHours, peer } = conversation
  const translating = useChat((state) => state.autoTranslate.includes(id))
  const canManage = Boolean(peer) || canManageChannel(me, conversation)

  const setTtl = async (value: string) => {
    const next = MESSAGE_TTLS.find((hours) => String(hours) === value) ?? null
    try {
      await engine.changeConversation(api.setTtl(id, next))
    } catch (error) {
      toast(describeError(t, error))
    }
  }
  return (
    <>
      <Section title={t('translate.title')} icon="translate">
        <Switch
          label={t('translate.auto')}
          checked={translating}
          onChange={(on) => engine.translator.setAuto(id, on)}
        />
        <p className="mt-1 text-[13px] text-muted">{t('translate.hint')}</p>
      </Section>
      <Section title={t('room.safety')} icon="shield">
        <Select
          label={t('ttl.title')}
          hint={t('ttl.hint')}
          disabled={!canManage}
          options={[
            { value: 'off', label: t('ttl.off') },
            ...MESSAGE_TTLS.map((hours) => ({
              value: String(hours),
              label: t('ttl.days', { count: hours / DAY }),
            })),
          ]}
          value={String(ttlHours ?? 'off')}
          onChange={setTtl}
        />
      </Section>
    </>
  )
}
