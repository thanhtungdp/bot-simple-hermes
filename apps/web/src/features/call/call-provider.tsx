import type { Conversation } from '@simple/contracts'
import { toast } from '@simple/ui-web'
import { createContext, type ReactNode, useContext, useEffect, useState } from 'react'
import { useStore } from 'zustand'
import { useEngine } from '../../app/chat-provider'
import { useLocale } from '../../app/locale'
import { api } from '../../lib/api'
import { describeError } from '../../lib/describe-error'
import { type CallState, Calls, MicBlocked, NoVoice } from './call-store'

const Context = createContext<Calls | null>(null)

export function CallProvider({ children }: { children: ReactNode }) {
  const engine = useEngine()
  const [calls] = useState(() => new Calls(api, engine))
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

export function useStartCall() {
  const calls = useCalls()
  const { t, locale } = useLocale()
  return async (conversation: Conversation, topicId: string | null) => {
    try {
      await calls.start({ conversation, topicId }, locale)
    } catch (error) {
      if (error instanceof MicBlocked) toast(t('voice.blocked'))
      else if (error instanceof NoVoice) toast(t('call.unsupported'))
      else toast(describeError(t, error))
    }
  }
}
