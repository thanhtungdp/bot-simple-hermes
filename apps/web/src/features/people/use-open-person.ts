import { toast } from '@simple/ui-web'
import { useNavigate } from 'react-router'
import { useEngine } from '../../app/chat-provider'
import { useLocale } from '../../app/locale'
import { describeError } from '../../lib/describe-error'

/** Mở cuộc nhắn riêng với một người. */
export function useOpenPerson() {
  const { t } = useLocale()
  const engine = useEngine()
  const navigate = useNavigate()
  return async (id: string) => {
    try {
      navigate(`/c/${await engine.openPerson(id)}`)
    } catch (error) {
      toast(describeError(t, error))
    }
  }
}
