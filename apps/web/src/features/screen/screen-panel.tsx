import type { AgentLook } from '@simple/contracts'
import { BotFace, Button, cx, IconButton, Spinner } from '@simple/ui-web'
import { type FormEvent, type ReactNode, useState } from 'react'
import { useLocale } from '../../app/locale'
import { describeError } from '../../lib/describe-error'
import type { KeyName } from './screen-keys'
import { useScreen } from './use-screen'

const SHORT_KEYS: [KeyName, string][] = [
  ['Enter', 'Enter'],
  ['Tab', 'Tab'],
  ['Escape', 'Esc'],
  ['Backspace', '⌫'],
  ['Left', '←'],
  ['Up', '↑'],
  ['Down', '↓'],
  ['Right', '→'],
]

/** Gõ cả câu rồi gửi. Điện thoại không có bàn phím rời, và bộ gõ tiếng Việt không gõ thẳng vào hình được. */
function TypeBar({
  onType,
  onPress,
}: {
  onType: (text: string) => void
  onPress: (key: KeyName) => void
}) {
  const { t } = useLocale()
  const [text, setText] = useState('')
  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (!text) return
    onType(text)
    setText('')
  }
  return (
    <form
      onSubmit={submit}
      className="flex shrink-0 flex-col gap-2 border-t border-line p-2 pb-[calc(8px+env(safe-area-inset-bottom))]"
    >
      <div className="flex items-center gap-1 rounded-full border border-field-line p-0.5 focus-within:border-accent">
        <input
          value={text}
          onChange={(event) => setText(event.target.value)}
          aria-label={t('screen.type')}
          placeholder={t('screen.type')}
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          className="min-h-10 min-w-0 flex-1 bg-transparent px-4 text-[16px] outline-none"
        />
        <IconButton
          filled
          type="submit"
          icon="send"
          label={t('screen.sendText')}
          disabled={!text}
        />
      </div>
      <div className="flex gap-1.5 overflow-x-auto">
        {SHORT_KEYS.map(([key, label]) => (
          <button
            key={key}
            type="button"
            aria-label={key}
            onClick={() => onPress(key)}
            className="min-h-10 min-w-11 shrink-0 grow rounded-xl bg-secondary px-2 text-[14px] font-semibold"
          >
            {label}
          </button>
        ))}
      </div>
    </form>
  )
}

function Message({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-3 px-6 text-center">
      {title && <p className="text-lg font-bold">{title}</p>}
      {children}
    </div>
  )
}

/** Màn hình máy tính của bot: xem trực tiếp, và cầm chuột thay bot khi cần đăng nhập hay xử lý hộ. */
export function ScreenPanel({ agent, onClose }: { agent: AgentLook; onClose: () => void }) {
  const { t } = useLocale()
  const screen = useScreen(agent.id)
  const { status, notice, live, error } = screen
  const [large, setLarge] = useState(false)
  const [busy, setBusy] = useState(false)
  const mine = notice?.holder === 'me'
  const wait = async (task: Promise<void>) => {
    setBusy(true)
    await task
    setBusy(false)
  }

  const holder = () => {
    if (!status?.running) return t('screen.off')
    if (!live || !notice) return t('screen.connecting')
    if (notice.holder === 'other') {
      return notice.name ? t('screen.otherName', { name: notice.name }) : t('screen.other')
    }
    return t(mine ? 'screen.me' : 'screen.bot')
  }
  return (
    <section
      aria-label={t('screen.of', { name: agent.name })}
      className={cx(
        'flex min-w-0 flex-col bg-surface',
        large ? 'fixed inset-0 z-40 pt-[env(safe-area-inset-top)]' : 'h-full w-full',
      )}
    >
      <header className="flex h-16 shrink-0 items-center gap-2 border-b border-line px-3">
        <BotFace
          color={agent.color}
          shape={agent.shape}
          mood={mine ? 'sleep' : 'working'}
          size={36}
        />
        <div className="min-w-0 flex-1">
          <h2 className="truncate font-bold">{t('screen.title')}</h2>
          <p
            role="status"
            className={cx('truncate text-[13px]', mine ? 'text-danger' : 'text-muted')}
          >
            {holder()}
          </p>
        </div>
        {status?.running && (
          <IconButton
            icon="stop"
            label={t('screen.stop')}
            disabled={busy}
            onClick={() => void wait(screen.stop())}
          />
        )}
        <IconButton
          icon={large ? 'chevronDown' : 'expand'}
          label={t(large ? 'screen.shrink' : 'screen.expand')}
          onClick={() => setLarge(!large)}
        />
        <IconButton icon="close" label={t('common.close')} onClick={onClose} />
      </header>
      {Boolean(error ?? notice?.error) && (
        <p role="alert" className="bg-danger-soft px-4 py-2 text-sm text-danger">
          {error ? describeError(t, error) : notice?.error}
        </p>
      )}
      {!status && !error && (
        <Message>
          <Spinner size={28} />
        </Message>
      )}
      {status && !status.installed && (
        <Message title={t('screen.missing')}>
          <p className="max-w-90 text-muted">{t('screen.missingHint')}</p>
          <code className="rounded-xl bg-secondary px-3 py-2 text-[13px] select-all">
            {status.installCommand ?? 'hermes computer-use screen install'}
          </code>
        </Message>
      )}
      {status?.installed && !status.running && (
        <Message title={t('screen.off')}>
          <p className="max-w-90 text-muted">{status.blocker ?? t('screen.offHint')}</p>
          <Button
            icon="play"
            loading={busy}
            disabled={Boolean(status.blocker)}
            onClick={() => void wait(screen.start())}
          >
            {t('screen.start')}
          </Button>
        </Message>
      )}
      {status?.running && (
        <>
          <div className="remote-screen relative min-h-0 flex-1">
            <div ref={screen.host} className="absolute inset-0" />
            {mine && (
              <span className="pointer-events-none absolute inset-0 border-3 border-danger" />
            )}
            {!live && (
              <span className="absolute inset-0 grid place-items-center text-accent">
                <Spinner size={28} />
              </span>
            )}
          </div>
          <div className="flex shrink-0 items-center gap-3 border-t border-line px-3 py-2">
            <p className="min-w-0 flex-1 text-[13px] text-muted">
              {notice?.holder !== 'other' && t(mine ? 'screen.meHint' : 'screen.watchHint')}
            </p>
            {notice?.holder === 'other' && (
              <Button variant="quiet" onClick={screen.handBack}>
                {t('screen.handBack')}
              </Button>
            )}
            <Button
              variant={mine ? 'secondary' : 'primary'}
              disabled={!live || !notice}
              onClick={mine ? screen.handBack : screen.take}
            >
              {t(mine ? 'screen.handBack' : 'screen.take')}
            </Button>
          </div>
          {mine && <TypeBar onType={(text) => void screen.type(text)} onPress={screen.press} />}
        </>
      )}
    </section>
  )
}
