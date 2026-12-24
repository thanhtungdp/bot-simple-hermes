import type { Conversation } from '@simple/contracts'
import { Switch, toast } from '@simple/ui-web'
import { useEngine } from '../../app/chat-provider'
import { useLocale } from '../../app/locale'
import { useMe } from '../../app/session'
import { api } from '../../lib/api'
import { canManageChannel } from '../../lib/can-manage'
import { describeError } from '../../lib/describe-error'

/** Công tắc chia topic, trong bảng thông tin kênh và bot. */
export function TopicSwitch({ conversation }: { conversation: Conversation }) {
  const { t } = useLocale()
  const engine = useEngine()
  const me = useMe()
  const { id, topicsEnabled } = conversation
  const change = async (enabled: boolean) => {
    try {
      await engine.changeConversation(api.setTopics(id, enabled))
    } catch (error) {
      toast(describeError(t, error))
    }
  }
  return (
    <div className="border-t border-line px-2 py-3">
      <Switch
        label={<span className="font-semibold">{t('topic.section')}</span>}
        checked={topicsEnabled}
        disabled={!canManageChannel(me, conversation)}
        onChange={change}
      />
      <p className="text-[13px] text-muted">
        {t(conversation.agent ? 'topic.enableBotHint' : 'topic.enableHint')}
      </p>
    </div>
  )
}
