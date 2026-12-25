import { contentUrl } from '@simple/chat-core'
import { type AudioPlayer, createAudioPlayer, setAudioModeAsync } from 'expo-audio'
import { useSyncExternalStore } from 'react'
import { authHeaders, serverOrigin } from '../../lib/server'

interface Playback {
  id: string
  playing: boolean
  at: number
  speed: number
}

/** Cả app chỉ có một máy nghe: mở bản này thì bản kia dừng, cuộn đi chỗ khác vẫn nghe tiếp. */
let player: AudioPlayer | undefined
let now: Playback = { id: '', playing: false, at: 0, speed: 1 }
const watchers = new Set<() => void>()

const update = (change: Partial<Playback>) => {
  now = { ...now, ...change }
  for (const watch of watchers) watch()
}

export function toggle(id: string) {
  if (now.id === id && player) {
    if (now.playing) return player.pause()
    return player.play()
  }
  player?.remove()
  void setAudioModeAsync({ playsInSilentMode: true, allowsRecording: false })
  const next = createAudioPlayer(
    { uri: serverOrigin() + contentUrl(id), headers: authHeaders() },
    { updateInterval: 200 },
  )
  player = next
  update({ id, playing: true, at: 0 })
  next.addListener('playbackStatusUpdate', (status) => {
    if (player !== next) return
    if (status.didJustFinish) {
      next.pause()
      void next.seekTo(0)
      return update({ playing: false, at: 0 })
    }
    if (status.isLoaded) update({ playing: status.playing, at: status.currentTime })
  })
  next.setPlaybackRate(now.speed)
  next.play()
}

export function seek(seconds: number) {
  update({ at: seconds })
  void player?.seekTo(seconds)
}

export function setSpeed(speed: number) {
  player?.setPlaybackRate(speed)
  update({ speed })
}

export const pause = () => player?.pause()

const subscribe = (watch: () => void) => {
  watchers.add(watch)
  return () => watchers.delete(watch)
}

const IDLE: Playback = { id: '', playing: false, at: 0, speed: 1 }
/** Chỉ dòng đang phát phải vẽ lại, các tin thoại khác đứng yên. */
export const usePlayback = (id: string) =>
  useSyncExternalStore(subscribe, () => (now.id === id ? now : IDLE))
