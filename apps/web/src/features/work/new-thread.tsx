import {
  api,
  describeError,
  type LocalFile,
  newThreadPlace,
  placeKey,
  startThread,
} from '@simple/chat-core'
import type { Conversation } from '@simple/contracts'
import { BotFace, cx, IconButton, toast } from '@simple/ui-web'
import { type ReactNode, useMemo, useState } from 'react'
import { useNavigate } from 'react-router'
import { useEngine } from '../../app/chat-provider'
import { useLocale } from '../../app/locale'
import { Composer } from '../chat/composer'
import { DropZone } from '../files/drop-zone'
import { newPath } from './panes'
import { useBots, type WorkBot } from './use-bots'

function BotChips({
  bots,
  current,
  onPick,
}: {
  bots: WorkBot[]
  current: string | undefined
  onPick: (bot: WorkBot) => void
}) {
  const { t } = useLocale()
  return (
    <fieldset
      aria-label={t('work.pickBot')}
      className="flex max-h-48 max-w-140 flex-wrap justify-center gap-2 overflow-y-auto p-1"
    >
      {bots.map((bot) => {
        const picked = bot.agent.id === current
        return (
          <button
            key={bot.agent.id}
            type="button"
            aria-pressed={picked}
            onClick={() => onPick(bot)}
            className={cx(
              'flex min-h-11 items-center gap-2 rounded-full border bg-surface pr-4 pl-2 text-sm font-semibold',
              picked ? 'border-accent text-accent' : 'border-line hover:bg-hover',
            )}
          >
            <BotFace
              color={bot.agent.color}
              shape={bot.agent.shape}
              avatar={bot.agent.avatar}
              size={26}
            />
            {bot.agent.name}
          </button>
        )
      })}
    </fieldset>
  )
}

/** Ô soạn việc mới. Gửi câu đầu tiên thì mới thật sự mở thread, tên lấy từ chính câu đó. */
export function NewThread({
  conversation,
  inside,
  quiet = false,
  onBack,
  actions,
  onStarted,
}: {
  conversation: Conversation
  /** Nằm cạnh các khung khác. */
  inside: boolean
  quiet?: boolean
  onBack: (() => void) | undefined
  /** Nút ở góc phải đầu khung. */
  actions?: ReactNode
  onStarted: (topicId: string) => void
}) {
  const { t } = useLocale()
  const engine = useEngine()
  const navigate = useNavigate()
  const bots = useBots()
  const { id, agent, title } = conversation
  const place = useMemo(() => newThreadPlace(id), [id])
  const key = placeKey(place)
  const [busy, setBusy] = useState(false)

  const start = async (text: string, files: LocalFile[]) => {
    setBusy(true)
    try {
      const first = { text, files, untitled: t('work.newThread') }
      const topicId = await startThread(engine, api, id, first)
      engine.drafts.setText(key, '')
      engine.drafts.setFiles(key, [])
      onStarted(topicId)
    } catch (error) {
      // Chữ và file vẫn nằm trong ô nhập để gửi lại.
      toast(describeError(t, error))
      setBusy(false)
    }
  }
  /** Đổi bot thì mang theo những gì đang soạn. */
  const pick = async (bot: WorkBot) => {
    if (bot.agent.id === agent?.id) return
    try {
      const next = bot.conversation?.id ?? (await engine.openAgent(bot.agent.id))
      const to = placeKey(newThreadPlace(next))
      const { drafts, draftFiles } = engine.store.getState()
      if (drafts[key]?.trim()) engine.drafts.setText(to, drafts[key])
      if (draftFiles[key]?.length) engine.drafts.setFiles(to, draftFiles[key])
      engine.drafts.setText(key, '')
      engine.drafts.setFiles(key, [])
      navigate(newPath(next), { replace: true })
    } catch (error) {
      toast(describeError(t, error))
    }
  }
  return (
    <DropZone place={place} wallpaper={null} inside={inside}>
      <header className="pane flex h-16 shrink-0 items-center gap-2 border-b border-line px-2 sm:px-4">
        {onBack && <IconButton icon="back" label={t('common.back')} onClick={onBack} />}
        <h1 className="min-w-0 flex-1 truncate pl-1 font-bold">{t('work.newThread')}</h1>
        {actions}
      </header>
      <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-5 overflow-y-auto px-4 text-center">
        {agent && (
          <BotFace color={agent.color} shape={agent.shape} avatar={agent.avatar} size={72} />
        )}
        <p className="text-xl font-bold text-balance">{t('work.ask', { name: title })}</p>
        {bots.length > 1 && (
          <BotChips bots={bots} current={agent?.id} onPick={(bot) => void pick(bot)} />
        )}
      </div>
      <Composer
        conversation={conversation}
        place={place}
        placeholder={t('chat.placeholder', { name: title })}
        quiet={quiet}
        busy={busy}
        onStart={(text, files) => void start(text, files)}
      />
    </DropZone>
  )
}
