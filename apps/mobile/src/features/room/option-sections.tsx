import { nativeTheme, themeById, WALLPAPERS, wallpaperById } from '@simple/brand'
import { api, canManageChannel } from '@simple/chat-core'
import type { Conversation } from '@simple/contracts'
import { MESSAGE_TTLS } from '@simple/contracts/limits'
import { View } from 'react-native'
import { SvgXml } from 'react-native-svg'
import { useAct } from '../../lib/act'
import { useChat, useEngine } from '../../state/chat'
import { useLocale } from '../../state/locale'
import { useMe } from '../../state/session'
import { makeStyles, useLook } from '../../state/theme'
import { Choices } from '../../ui/choices'
import { Picker } from '../../ui/picker'
import { Txt } from '../../ui/text'
import { Toggle } from '../../ui/toggle'
import { Section } from './section'

const DAY = 24
const INHERIT = 'inherit'
const OFF = 'off'

const useStyles = makeStyles(() => ({
  sample: { width: '100%', height: 56, borderRadius: 10, overflow: 'hidden' },
}))

function Sample({ wallpaper }: { wallpaper: string | null | undefined }) {
  const styles = useStyles()
  const { theme, reading } = useMe()
  const { dark } = useLook()
  const { backdrop, wall, sheet } = nativeTheme(
    themeById(theme, dark),
    reading,
    wallpaperById(wallpaper),
  )
  return (
    <View
      style={[styles.sample, { backgroundColor: wall }, backdrop && { backgroundImage: backdrop }]}
    >
      {sheet && <SvgXml xml={sheet} width="100%" height="100%" />}
    </View>
  )
}

/** Dịch tin nhận được, hình nền chỉ mình thấy, và tin tự xóa. */
export function OptionSections({ conversation }: { conversation: Conversation }) {
  const { t, locale } = useLocale()
  const engine = useEngine()
  const act = useAct()
  const me = useMe()
  const { id, ttlHours, peer, wallpaper } = conversation
  const translating = useChat((state) => state.autoTranslate.includes(id))
  const canManage = Boolean(peer) || canManageChannel(me, conversation)
  const change = (task: () => Promise<Conversation>) =>
    void act(() => engine.changeConversation(task()))
  return (
    <>
      <Section title={t('translate.title')} icon="translate">
        <Toggle
          label={t('translate.auto')}
          hint={t('translate.hint')}
          value={translating}
          onChange={(on) => engine.translator.setAuto(id, on)}
        />
      </Section>
      <Section title={t('wallpaper.title')} icon="palette">
        <Txt size={13} tone="muted">
          {t('wallpaper.roomHint')}
        </Txt>
        <Choices
          label={t('wallpaper.title')}
          basis={92}
          value={wallpaper === null ? INHERIT : wallpaperById(wallpaper).id}
          options={[
            {
              value: INHERIT,
              label: t('wallpaper.inherit'),
              preview: <Sample wallpaper={me.wallpaper} />,
            },
            ...WALLPAPERS.map((item) => ({
              value: item.id as string,
              label: item.name[locale],
              preview: <Sample wallpaper={item.id} />,
            })),
          ]}
          onChange={(next) =>
            change(() => api.setPreferences(id, { wallpaper: next === INHERIT ? null : next }))
          }
        />
      </Section>
      <Section title={t('room.safety')} icon="shield">
        <Txt weight={600}>{t('ttl.title')}</Txt>
        <Txt size={13} tone="muted">
          {t('ttl.hint')}
        </Txt>
        <Picker
          label={t('ttl.title')}
          disabled={!canManage}
          value={String(ttlHours ?? OFF)}
          options={[
            { value: OFF, label: t('ttl.off') },
            ...MESSAGE_TTLS.map((hours) => ({
              value: String(hours),
              label: t('ttl.days', { count: hours / DAY }),
            })),
          ]}
          onChange={(value) =>
            change(() =>
              api.setTtl(id, MESSAGE_TTLS.find((hours) => String(hours) === value) ?? null),
            )
          }
        />
      </Section>
    </>
  )
}
