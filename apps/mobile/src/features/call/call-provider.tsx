import { api, type CallState, Calls, describeError, MicBlocked, NoVoice } from '@simple/chat-core'
import type { Conversation } from '@simple/contracts'
import * as Haptics from 'expo-haptics'
import { createContext, type ReactNode, useContext, useEffect, useState } from 'react'
import { useStore } from 'zustand'
import { useEngine } from '../../state/chat'
import { useLocale } from '../../state/locale'
import { useMe } from '../../state/session'
import { IconButton } from '../../ui/button'
import { toast } from '../../ui/toast'
import { pause } from '../voice/playback'
import { dial } from './dial'

const Context = createContext<Calls | null>(null)

export function CallProvider({ children }: { children: ReactNode }) {
  const engine = useEngine()
  const [calls] = useState(() => new Calls(api, engine, dial))
  useEffect(() => () => calls.end(), [calls])
  return <Context value={calls}>{children}</Context>
}

export function useCalls(): Calls {
  const calls = useContext(Context)
  if (!calls) throw new Error('Thiếu CallProvider')
  return calls
}

export const useCall = <T,>(select: (call: CallState | null) => T): T =>
  useStore(useCalls().store, ({ call }) => select(call))

/** Gọi cho bot của một cuộc trò chuyện. Chưa gọi được thì báo lý do. */
export function useStartCall() {
  const { t, locale } = useLocale()
  const calls = useCalls()
  const manages = useMe().permissions.includes('agents.manage')
  return async (conversation: Conversation, topicId: string | null) => {
    void Haptics.selectionAsync()
    pause()
    try {
      await calls.start({ conversation, topicId }, locale)
    } catch (error) {
      if (error instanceof MicBlocked) toast(t('voice.allow'))
      else if (error instanceof NoVoice) toast(t(manages ? 'call.setUpOnWeb' : 'setup.askAdmin'))
      else toast(describeError(t, error))
    }
  }
}

/** Nói trong topic nào thì tin nằm ở topic đó. */
export function CallButton({
  conversation,
  topicId,
}: {
  conversation: Conversation
  topicId: string | null
}) {
  const { t } = useLocale()
  const start = useStartCall()
  const busy = useCall((call) => call !== null)
  if (!conversation.agent) return null
  return (
    <IconButton
      icon="phone"
      label={t('call.start', { name: conversation.title })}
      disabled={busy}
      onPress={() => void start(conversation, topicId)}
    />
  )
}
