import { describeError } from '@simple/chat-core'
import { toast } from '@simple/ui-web'
import { useNavigate } from 'react-router'
import { useEngine } from '../../app/chat-provider'
import { useLocale } from '../../app/locale'
import { newPath } from './panes'

/** Mở ô soạn thread mới với một bot. Chưa từng nhắn thì tạo cuộc nhắn riêng trước. */
export function useNewThread() {
  const { t } = useLocale()
  const engine = useEngine()
  const navigate = useNavigate()
  return async (conversationId: string | undefined, agentId: string) => {
    try {
      navigate(newPath(conversationId ?? (await engine.openAgent(agentId))))
    } catch (error) {
      toast(describeError(t, error))
    }
  }
}
