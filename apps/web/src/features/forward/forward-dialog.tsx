import {
  api,
  describeError,
  type ForwardSource,
  type ForwardTarget,
  forwardTargets,
  sendForward,
  toggledTarget,
} from '@simple/chat-core'
import { MAX_FORWARD_TARGETS, MAX_MESSAGE_LENGTH } from '@simple/contracts/limits'
import { searchKey } from '@simple/i18n'
import { Button, Dialog, Icon, toast } from '@simple/ui-web'
import { type FormEvent, useCallback, useMemo, useRef, useState } from 'react'
import { useChat, useEngine } from '../../app/chat-provider'
import { useLocale } from '../../app/locale'
import { useMe } from '../../app/session'
import { TargetRow } from './target-row'

const PILL =
  'flex min-h-11 min-w-0 items-center gap-2 rounded-full bg-secondary px-4 text-muted focus-within:outline-2 focus-within:outline-accent'
const INPUT = 'min-w-0 flex-1 bg-transparent text-ink outline-none placeholder:text-muted'

/** Danh sách được chụp lại lúc mở, để tin mới tới không làm các dòng đổi chỗ dưới con trỏ. */
function useTargets(source: ForwardSource) {
  const me = useMe()
  const { store } = useEngine()
  // Danh bạ có thể tải xong sau khi mở.
  const agents = useChat((state) => state.agents)
  const people = useChat((state) => state.people)
  return useMemo(
    () =>
      forwardTargets(
        { conversations: store.getState().conversations, agents, people },
        me.id,
        source.conversationId,
      ),
    [store, agents, people, me.id, source.conversationId],
  )
}

/** Chọn nơi nhận, thêm lời nhắn nếu muốn, rồi gửi một lượt. */
export function ForwardDialog({ source, onClose }: { source: ForwardSource; onClose: () => void }) {
  const { t } = useLocale()
  const engine = useEngine()
  const targets = useTargets(source)
  const [search, setSearch] = useState('')
  const [picked, setPicked] = useState<readonly ForwardTarget[]>([])
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const clientId = useRef(crypto.randomUUID())
  const key = searchKey(search.trim())
  const shown = targets.filter((item) => item.key.includes(key))
  const chosen = new Set(picked.map(({ id }) => id))
  const latest = useRef(picked)
  latest.current = picked
  const toggle = useCallback(
    (item: ForwardTarget) => {
      const next = toggledTarget(latest.current, item)
      if (next) setPicked(next)
      else toast(t('forward.tooMany', { count: MAX_FORWARD_TARGETS }))
    },
    [t],
  )
  const send = async (event: FormEvent) => {
    event.preventDefault()
    if (busy || picked.length === 0) return
    setBusy(true)
    try {
      await sendForward(
        { engine, api },
        { source, targets: picked, note, clientId: clientId.current },
      )
      toast(t('forward.done'))
      onClose()
    } catch (error) {
      toast(describeError(t, error))
      setBusy(false)
    }
  }
  return (
    <Dialog open tall onClose={onClose} title={t('message.forward')} closeLabel={t('common.close')}>
      <div className="px-4 pb-2">
        <label className={PILL}>
          <Icon name="search" size={18} />
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder={t('forward.find')}
            aria-label={t('forward.find')}
            className={INPUT}
          />
        </label>
      </div>
      <ul className="min-h-0 flex-1 overflow-y-auto px-2">
        {shown.map((item) => (
          <TargetRow key={item.id} item={item} on={chosen.has(item.id)} onToggle={toggle} />
        ))}
        {shown.length === 0 && (
          <li className="px-2 py-6 text-center text-muted">{t('chat.noResult')}</li>
        )}
      </ul>
      <form onSubmit={send} className="border-t border-line px-4 pt-3 pb-4">
        {picked.length > 0 && (
          <p aria-live="polite" className="truncate px-1 pb-2 font-semibold text-accent text-sm">
            {picked.map(({ name }) => name).join(', ')}
          </p>
        )}
        <div className="flex items-center gap-2">
          <label className={`${PILL} flex-1`}>
            <input
              value={note}
              onChange={(event) => setNote(event.target.value)}
              maxLength={MAX_MESSAGE_LENGTH}
              placeholder={t('forward.note')}
              aria-label={t('forward.note')}
              autoComplete="off"
              className={INPUT}
            />
          </label>
          <Button type="submit" loading={busy} disabled={picked.length === 0}>
            {picked.length > 1 ? `${t('chat.send')} (${picked.length})` : t('chat.send')}
          </Button>
        </div>
      </form>
    </Dialog>
  )
}
