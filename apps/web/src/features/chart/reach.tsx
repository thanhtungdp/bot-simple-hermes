import type { Holder } from '@simple/chat-core'
import { describeError } from '@simple/chat-core'
import { IconButton, toast } from '@simple/ui-web'
import { useNavigate } from 'react-router'
import { useEngine } from '../../app/chat-provider'
import { useLocale } from '../../app/locale'
import { useMe } from '../../app/session'
import { useCall, useStartCall } from '../call/call-provider'
import { canCall } from '../call/dial'
import { useChartModel } from './chart-context'

/** Nhắn tin hoặc gọi cho người đang ngồi ghế. Hiện mới gọi được cho bot. */
export function Reach({ holder }: { holder: Holder }) {
  const { t } = useLocale()
  const me = useMe()
  const engine = useEngine()
  const navigate = useNavigate()
  const start = useStartCall()
  const busy = useCall((call) => call !== null)
  const { directory } = useChartModel()
  const { id, kind, name } = holder
  // Bot mà người xem không được dùng thì không có trong danh bạ.
  if (id === me.id || !directory.some((one) => one.id === id)) return null
  const bot = kind === 'bot'
  const enter = () => (bot ? engine.openAgent(id) : engine.openPerson(id))
  const fail = (error: unknown) => toast(describeError(t, error))
  const chat = () => enter().then((conversationId) => void navigate(`/c/${conversationId}`), fail)
  const call = async () => {
    const find = () =>
      engine.store
        .getState()
        .conversations.find((one) => one.agent?.id === id && one.kind === 'direct')
    // Đã từng nhắn với bot thì gọi ngay trong cú bấm, vì Safari chỉ cho phát tiếng lúc đó.
    if (!find()) await enter().catch(fail)
    const conversation = find()
    if (conversation) await start(conversation, null)
  }
  return (
    <>
      <IconButton icon="chat" label={t('person.message', { name })} onClick={() => void chat()} />
      {bot && canCall() && (
        <IconButton
          icon="phone"
          label={t('call.start', { name })}
          disabled={busy}
          onClick={() => void call()}
        />
      )}
    </>
  )
}
