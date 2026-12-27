import type { Holder } from '@simple/chat-core'
import { useAct } from '../../lib/act'
import { useGo } from '../../lib/go'
import { useEngine } from '../../state/chat'
import { useLocale } from '../../state/locale'
import { useMe } from '../../state/session'
import { IconButton } from '../../ui/button'
import { useCall, useStartCall } from '../call/call-provider'
import { useChartEdit, useHolders } from './use-chart'

/** Nhắn tin hoặc gọi cho người đang ngồi ghế. Hiện mới gọi được cho bot. */
export function Reach({ holder }: { holder: Holder }) {
  const { t } = useLocale()
  const me = useMe()
  const engine = useEngine()
  const act = useAct()
  const go = useGo()
  const start = useStartCall()
  const busy = useCall((call) => call !== null)
  const { close } = useChartEdit()
  const { directory } = useHolders()
  const { id, kind, name } = holder
  // Bot mà người xem không được dùng thì không có trong danh bạ.
  if (id === me.id || !directory.some((one) => one.id === id)) return null
  const bot = kind === 'bot'
  const enter = () => (bot ? engine.openAgent(id) : engine.openPerson(id))
  const chat = () =>
    act(async () => {
      const conversationId = await enter()
      close()
      go.chat({ conversationId })
    })
  const call = () =>
    act(async () => {
      const conversationId = await enter()
      const { conversations } = engine.store.getState()
      const conversation = conversations.find((one) => one.id === conversationId)
      if (!conversation) return
      close()
      await start(conversation, null)
    })
  return (
    <>
      <IconButton icon="chat" label={t('person.message', { name })} onPress={() => void chat()} />
      {bot && (
        <IconButton
          icon="phone"
          label={t('call.start', { name })}
          disabled={busy}
          onPress={() => void call()}
        />
      )}
    </>
  )
}
