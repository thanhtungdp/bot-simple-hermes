import { api, canManageChannel, describeError } from '@simple/chat-core'
import type { Conversation } from '@simple/contracts'
import { MESSAGE_TTLS } from '@simple/contracts/limits'
import { Select, toast } from '@simple/ui-web'
import { useEngine } from '../../app/chat-provider'
import { useLocale } from '../../app/locale'
import { useMe } from '../../app/session'
import { WallpaperCards } from '../settings/wallpaper-cards'
import { Section } from './section'

const DAY = 24

/** Hình nền chỉ mình thấy, ở riêng cuộc trò chuyện này. */
function RoomWallpaper({ conversation: { id, wallpaper } }: { conversation: Conversation }) {
  const { t } = useLocale()
  const engine = useEngine()
  const change = async (next: string | null) => {
    try {
      await engine.changeConversation(api.setPreferences(id, { wallpaper: next }))
    } catch (error) {
      toast(describeError(t, error))
    }
  }
  return (
    <>
      <p className="mb-3 text-[13px] text-muted">{t('wallpaper.roomHint')}</p>
      <WallpaperCards value={wallpaper} inherit onChange={(next) => void change(next)} />
    </>
  )
}

/** Hình nền, và tin tự xóa. */
export function OptionSections({ conversation }: { conversation: Conversation }) {
  const { t } = useLocale()
  const engine = useEngine()
  const me = useMe()
  const { id, ttlHours, peer } = conversation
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
      <Section title={t('wallpaper.title')} icon="palette">
        <RoomWallpaper conversation={conversation} />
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
