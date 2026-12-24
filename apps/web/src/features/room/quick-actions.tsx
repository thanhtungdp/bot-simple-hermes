import type { Conversation } from '@simple/contracts'
import { cx, Icon, type IconName, toast } from '@simple/ui-web'
import { useEngine } from '../../app/chat-provider'
import { useLocale } from '../../app/locale'
import { api } from '../../lib/api'
import { describeError } from '../../lib/describe-error'

function Quick(props: { icon: IconName; label: string; on?: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-pressed={props.on}
      onClick={props.onClick}
      className="flex w-24 flex-col items-center gap-1.5 text-[13px]"
    >
      <span
        className={cx(
          'grid size-11 place-items-center rounded-full',
          props.on ? 'bg-accent text-on-accent' : 'bg-secondary text-accent',
        )}
      >
        <Icon name={props.icon} size={20} />
      </span>
      {props.label}
    </button>
  )
}

/** Tắt thông báo và ghim lên đầu. Chỉ áp dụng cho người đang bấm. */
export function QuickActions({
  conversation,
  onSettings,
}: {
  conversation: Conversation
  /** Chỉ có khi người này được sửa bot. */
  onSettings?: (() => void) | undefined
}) {
  const { t } = useLocale()
  const engine = useEngine()
  const { id, muted, pinned } = conversation
  const change = async (next: { muted?: boolean; pinned?: boolean }) => {
    try {
      await engine.changeConversation(api.setPreferences(id, next))
    } catch (error) {
      toast(describeError(t, error))
    }
  }
  return (
    <div className="flex justify-center gap-2 pt-1 pb-4">
      <Quick
        icon={muted ? 'bellOff' : 'bell'}
        label={t(muted ? 'room.unmute' : 'room.mute')}
        on={muted}
        onClick={() => change({ muted: !muted })}
      />
      <Quick
        icon="pin"
        label={t(pinned ? 'room.unpin' : 'room.pin')}
        on={pinned}
        onClick={() => change({ pinned: !pinned })}
      />
      {onSettings && <Quick icon="settings" label={t('room.botSettings')} onClick={onSettings} />}
    </div>
  )
}
