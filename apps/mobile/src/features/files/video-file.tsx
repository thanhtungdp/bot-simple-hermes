import { contentUrl } from '@simple/chat-core'
import type { FileInfo } from '@simple/contracts'
import { useVideoPlayer, VideoView } from 'expo-video'
import { StyleSheet } from 'react-native'
import { authHeaders, serverOrigin } from '../../lib/server'

const styles = StyleSheet.create({ fill: { flex: 1 } })

export function VideoFile({ file }: { file: FileInfo }) {
  const player = useVideoPlayer(
    { uri: serverOrigin() + contentUrl(file.id), headers: authHeaders() },
    (made) => made.play(),
  )
  return <VideoView player={player} contentFit="contain" style={styles.fill} />
}
