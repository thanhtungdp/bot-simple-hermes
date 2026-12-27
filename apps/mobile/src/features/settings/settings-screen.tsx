import {
  DEFAULT_READING,
  nativeTheme,
  TEXT_FONTS,
  THEMES,
  themeById,
  wallpaperById,
} from '@simple/brand'
import { APPEARANCES, api, appearance, setAppearance } from '@simple/chat-core'
import type { Me } from '@simple/contracts'
import { LOCALES } from '@simple/i18n'
import Constants from 'expo-constants'
import { openBrowserAsync } from 'expo-web-browser'
import { Text, View } from 'react-native'
import { useStore } from 'zustand'
import { useAct } from '../../lib/act'
import { useTask } from '../../lib/use-task'
import { useLocale } from '../../state/locale'
import { useMe, useSession } from '../../state/session'
import { makeStyles, useLook } from '../../state/theme'
import { useTypeface } from '../../state/typeface'
import { Button } from '../../ui/button'
import { Choices } from '../../ui/choices'
import { PersonFace } from '../../ui/faces'
import { Card, Screen } from '../../ui/screen'
import { font, Txt } from '../../ui/text'
import { Toggle } from '../../ui/toggle'
import { PushCard } from '../notifications/push-card'

const SIZES = [15, 17, 20, 24] as const

const useStyles = makeStyles(() => ({
  person: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  sample: { width: '100%', height: 52, borderRadius: 10, padding: 8, gap: 5 },
  bubble: { height: 14, width: '60%', borderRadius: 7 },
  mine: { alignSelf: 'flex-end' },
  version: { textAlign: 'center' },
}))

const paint = (color: string) =>
  color.includes('gradient(') ? { backgroundImage: color } : { backgroundColor: color }

function ThemeSample({ id }: { id: string }) {
  const styles = useStyles()
  const { dark } = useLook()
  const look = nativeTheme(themeById(id, dark), DEFAULT_READING, wallpaperById(undefined))
  return (
    <View style={[styles.sample, paint(look.backdrop ?? look.wall)]}>
      <View style={[styles.bubble, { backgroundColor: look.bubbleThem }]} />
      <View style={[styles.bubble, styles.mine, paint(look.bubbleMe)]} />
    </View>
  )
}

function FontSample({ id }: { id: Me['reading']['font'] }) {
  const look = useLook()
  const face = useTypeface(id)
  return <Text style={[font({ ...look, face }, 20, 600), { color: look.ink }]}>Aă</Text>
}

export function SettingsScreen() {
  const { t, locale, setLocale } = useLocale()
  const me = useMe()
  const { patch, signOut, origin } = useSession()
  const act = useAct()
  const styles = useStyles()
  const { busy, run } = useTask()
  const { reading } = me
  const mode = useStore(appearance, (state) => state.mode)
  /** Đổi ngay để thấy kết quả, lưu không được thì trả lại như cũ. */
  const change = <K extends 'theme' | 'reading'>(
    key: K,
    value: Me[K],
    save: () => Promise<unknown>,
  ) =>
    void act(async () => {
      const before = { [key]: me[key] }
      patch({ [key]: value })
      try {
        await save()
      } catch (error) {
        patch(before)
        throw error
      }
    })
  const changeReading = (part: Partial<Me['reading']>) => {
    const next = { ...reading, ...part }
    change('reading', next, () => api.setReading(next))
  }
  return (
    <Screen title={t('settings.title')} root>
      <Card>
        <View style={styles.person}>
          <PersonFace id={me.id} name={me.name} size={60} />
          <View style={{ flex: 1 }}>
            <Txt size={18} weight={700}>
              {me.name}
            </Txt>
            <Txt size={14} tone="muted">
              {me.email}
            </Txt>
            <Txt size={13} tone="muted">
              {origin.replace(/^https?:\/\//, '')}
            </Txt>
          </View>
        </View>
      </Card>
      {/* Nền kéo thả chỉ chạy trên web, nên mở bằng trình duyệt ngay trong app. */}
      <Button
        variant="secondary"
        icon="orgChart"
        onPress={() => void act(() => openBrowserAsync(`${origin}/chart`))}
      >
        {t('chart.open')}
      </Button>
      <PushCard />
      <Card title={t('appearance.title')}>
        <Choices
          label={t('appearance.title')}
          basis={90}
          value={mode}
          options={APPEARANCES.map((value) => ({ value, label: t(`appearance.${value}`) }))}
          onChange={setAppearance}
        />
      </Card>
      <Card title={t('settings.theme')}>
        <Choices
          label={t('settings.theme')}
          basis={130}
          value={themeById(me.theme).id}
          options={THEMES.map(({ id, name }) => ({
            value: id as string,
            label: name[locale],
            preview: <ThemeSample id={id} />,
          }))}
          onChange={(theme) => change('theme', theme, () => api.setTheme(theme))}
        />
      </Card>
      <Card title={t('text.title')}>
        <Txt size={14} tone="muted">
          {t('text.hint')}
        </Txt>
        <Choices
          label={t('text.font')}
          basis={130}
          value={reading.font}
          options={TEXT_FONTS.map(({ id, name }) => ({
            value: id,
            label: name ?? t('text.fontSystem'),
            preview: <FontSample id={id} />,
          }))}
          onChange={(next) => changeReading({ font: next })}
        />
        <Choices
          label={t('text.size')}
          basis={64}
          value={reading.size}
          options={SIZES.map((size) => ({
            value: size,
            label: t(`text.size${size}`),
            preview: (
              <Txt size={size} weight={700} allowFontScaling={false}>
                Aa
              </Txt>
            ),
          }))}
          onChange={(size) => changeReading({ size })}
        />
        <Toggle
          label={t('text.bold')}
          hint={t('text.boldHint')}
          value={reading.bold}
          onChange={(bold) => changeReading({ bold })}
        />
        <Toggle
          label={t('text.clear')}
          hint={t('text.clearHint')}
          value={reading.clear}
          onChange={(clear) => changeReading({ clear })}
        />
      </Card>
      <Card title={t('common.language')}>
        <Choices
          label={t('common.language')}
          basis={120}
          value={locale}
          options={LOCALES.map(({ id, name }) => ({ value: id, label: name }))}
          onChange={(next) =>
            void act(async () => {
              await api.setLocale(next)
              setLocale(next)
            })
          }
        />
      </Card>
      <Button
        variant="secondary"
        icon="signOut"
        loading={busy}
        onPress={() => run(() => act(signOut))}
      >
        {t('settings.signOut')}
      </Button>
      <Txt size={13} tone="muted" style={styles.version}>
        {t('app.version', { version: Constants.expoConfig?.version ?? '' })}
      </Txt>
    </Screen>
  )
}
