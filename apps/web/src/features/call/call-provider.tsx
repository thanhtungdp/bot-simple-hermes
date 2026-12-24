import type { Conversation } from '@simple/contracts'
import { toast } from '@simple/ui-web'
import { createContext, type ReactNode, useContext, useEffect, useState } from 'react'
import { useStore } from 'zustand'
import { useEngine } from '../../app/chat-provider'
import { useLocale } from '../../app/locale'
import { useMe } from '../../app/session'
import { api } from '../../lib/api'
import { describeError } from '../../lib/describe-error'
import { VoiceSetupDialog } from '../setup/setup-dialogs'
import { type CallState, Calls, MicBlocked, NoVoice } from './call-store'

interface Setup {
  agentId: string
  dashboard: boolean
}

const Context = createContext<Calls | null>(null)
const AskSetup = createContext<(setup: Setup) => void>(() => {})

export function CallProvider({ children }: { children: ReactNode }) {
  const engine = useEngine()
  const [calls] = useState(() => new Calls(api, engine))
  useEffect(() => () => calls.end(), [calls])
  const [setup, setSetup] = useState<Setup>()
  return (
    <Context value={calls}>
      <AskSetup value={setSetup}>{children}</AskSetup>
      {setup && <VoiceSetupDialog {...setup} onClose={() => setSetup(undefined)} />}
    </Context>
  )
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
  const askSetup = useContext(AskSetup)
  const manages = useMe().permissions.includes('agents.manage')
  const { t, locale } = useLocale()
  return async (conversation: Conversation, topicId: string | null) => {
    try {
      await calls.start({ conversation, topicId }, locale)
    } catch (error) {
      if (error instanceof MicBlocked) toast(t('voice.blocked'))
      else if (error instanceof NoVoice) {
        const { agent } = conversation
        if (!manages || !agent) toast(t('setup.askAdmin'))
        else askSetup({ agentId: agent.id, dashboard: error.missing !== 'dashboard' })
      } else toast(describeError(t, error))
    }
  }
}
