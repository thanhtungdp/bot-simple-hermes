import { api } from '@simple/chat-core'
import type { Conversation } from '@simple/contracts'
import { openBrowserAsync } from 'expo-web-browser'
import { View } from 'react-native'
import { useAct } from '../../lib/act'
import { serverOrigin } from '../../lib/server'
import { useEngine } from '../../state/chat'
import { useLocale } from '../../state/locale'
import { useMe } from '../../state/session'
import { makeStyles, useLook } from '../../state/theme'
import { Icon, type IconName } from '../../ui/icon'
import { Press } from '../../ui/press'
import { Txt } from '../../ui/text'

const useStyles = makeStyles((look) => ({
  row: { flexDirection: 'row', justifyContent: 'center', gap: 8, paddingBottom: 14 },
  item: { width: 100, alignItems: 'center', gap: 6, paddingVertical: 6, borderRadius: 16 },
  disc: {
    width: 46,
    height: 46,
    borderRadius: 23,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: look.secondary,
  },
  on: { backgroundColor: look.accent },
  label: { textAlign: 'center' },
}))

function Quick(props: { icon: IconName; label: string; on?: boolean; onPress: () => void }) {
  const look = useLook()
  const styles = useStyles()
  return (
    <Press accessibilityState={{ selected: props.on }} onPress={props.onPress} style={styles.item}>
      <View style={[styles.disc, props.on && styles.on]}>
        <Icon name={props.icon} size={20} color={props.on ? look.onAccent : look.accent} />
      </View>
      <Txt size={13} style={styles.label}>
        {props.label}
      </Txt>
    </Press>
  )
}

/** Tắt thông báo và ghim lên đầu, chỉ cho người đang bấm. Cài đặt bot thì mở trên web. */
export function QuickActions({ conversation }: { conversation: Conversation }) {
  const { t } = useLocale()
  const me = useMe()
  const engine = useEngine()
  const act = useAct()
  const styles = useStyles()
  const { id, muted, pinned, agent } = conversation
  const change = (next: { muted?: boolean; pinned?: boolean }) =>
    void act(() => engine.changeConversation(api.setPreferences(id, next)))
  return (
    <View style={styles.row}>
      <Quick
        icon={muted ? 'bellOff' : 'bell'}
        label={t(muted ? 'room.unmute' : 'room.mute')}
        on={muted}
        onPress={() => change({ muted: !muted })}
      />
      <Quick
        icon="pin"
        label={t(pinned ? 'room.unpin' : 'room.pin')}
        on={pinned}
        onPress={() => change({ pinned: !pinned })}
      />
      {agent && me.permissions.includes('agents.manage') && (
        <Quick
          icon="settings"
          label={t('room.botSettings')}
          onPress={() => void act(() => openBrowserAsync(`${serverOrigin()}/settings/agents`))}
        />
      )}
    </View>
  )
}
