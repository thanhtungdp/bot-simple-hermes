import { clock } from '@simple/chat-core'
import type { FileInfo } from '@simple/contracts'
import { useRef } from 'react'
import { type GestureResponderEvent, Pressable, View } from 'react-native'
import { useLocale } from '../../state/locale'
import { makeStyles } from '../../state/theme'
import { IconButton } from '../../ui/button'
import { Press } from '../../ui/press'
import { Txt } from '../../ui/text'
import { seek, setSpeed, toggle, usePlayback } from './playback'

const SPEEDS = [1, 1.5, 2]
const BARS = 26

const useStyles = makeStyles((look) => ({
  box: {
    width: 260,
    maxWidth: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 6,
    marginBottom: 4,
    borderRadius: 14,
    backgroundColor: look.fileThem,
  },
  mine: { backgroundColor: look.fileMe },
  track: { flex: 1, height: 44, flexDirection: 'row', alignItems: 'center', gap: 2 },
  bar: { flex: 1, borderRadius: 2, backgroundColor: look.muted, opacity: 0.4 },
  heard: { backgroundColor: look.accent, opacity: 1 },
  speed: { minWidth: 36, height: 44, alignItems: 'center', justifyContent: 'center' },
}))

/** Máy chủ không gửi sóng âm, nên hình sóng chỉ là nét riêng của từng tin, dựng từ mã file. */
const heightOf = (id: string, index: number) =>
  8 + ((id.charCodeAt(index % id.length) * (index + 7)) % 20)

export function VoicePlayer({ file, mine }: { file: FileInfo; mine: boolean }) {
  const { t } = useLocale()
  const styles = useStyles()
  const { playing, at, speed } = usePlayback(file.id)
  const width = useRef(1)
  const length = file.duration ?? 1
  const started = playing || at > 0
  const jump = ({ nativeEvent }: GestureResponderEvent) => {
    if (started) seek(Math.min(1, nativeEvent.locationX / width.current) * length)
    else toggle(file.id)
  }
  return (
    <View style={[styles.box, mine && styles.mine]}>
      <IconButton
        filled
        icon={playing ? 'pause' : 'play'}
        label={t(playing ? 'voice.pause' : 'voice.play')}
        onPress={() => toggle(file.id)}
      />
      <Pressable
        accessibilityRole="adjustable"
        accessibilityLabel={t('voice.position')}
        accessibilityValue={{ text: clock(at) }}
        onLayout={({ nativeEvent }) => {
          width.current = nativeEvent.layout.width
        }}
        onPress={jump}
        style={styles.track}
      >
        {Array.from({ length: BARS }, (_, index) => (
          <View
            // biome-ignore lint/suspicious/noArrayIndexKey: các cột không bao giờ đổi chỗ
            key={index}
            pointerEvents="none"
            style={[
              styles.bar,
              { height: heightOf(file.id, index) },
              at / length > index / BARS && styles.heard,
            ]}
          />
        ))}
      </Pressable>
      <Press
        round
        accessibilityLabel={`${t('voice.speed')}: ${speed}x`}
        onPress={() => setSpeed(SPEEDS[(SPEEDS.indexOf(speed) + 1) % SPEEDS.length] ?? 1)}
        style={styles.speed}
      >
        <Txt size={12} weight={600}>
          {started ? `${speed}x` : clock(length)}
        </Txt>
      </Press>
    </View>
  )
}
