import { describeError, type Place, type RecordTarget, recordRoomsOf } from '@simple/chat-core'
import { type ReactNode, useEffect, useMemo, useState } from 'react'
import { ActivityIndicator, View } from 'react-native'
import { useStore } from 'zustand'
import { useChat, useEngine } from '../../state/chat'
import { useLocale } from '../../state/locale'
import { useMe } from '../../state/session'
import { useLook } from '../../state/theme'
import { Txt } from '../../ui/text'
import { ChatWall } from '../../ui/wall'
import { RoomFrame } from '../chat/room-frame'

const useRecordRoom = (id: string) =>
  useChat(({ rooms }) => Object.values(rooms).find(({ record }) => record?.id === id))

/** Số bình luận. Mở trang của dòng là lấy sẵn luôn các bình luận mới nhất. */
export function useCommentCount({ tableId, id }: RecordTarget): number {
  const rooms = recordRoomsOf(useEngine())
  const seq = useRecordRoom(id)?.lastSeq
  useEffect(() => void rooms.look({ tableId, id }), [rooms, tableId, id])
  // biome-ignore lint/correctness/useExhaustiveDependencies: đếm lại khi có bình luận mới
  useEffect(() => void rooms.recount({ tableId, id }), [rooms, tableId, id, seq])
  return useStore(rooms.counts, (counts) => counts[id] ?? 0)
}

/** Bình luận của một dòng, dùng lại nguyên khung chat: gọi @, gửi ảnh, thả cảm xúc, bot trả lời. */
export function RecordComments(
  props: RecordTarget & { header: ReactNode; at: string | undefined; jumpKey: string | undefined },
) {
  const { t } = useLocale()
  const engine = useEngine()
  const { accent } = useLook()
  const { tableId, id, header, at, jumpKey = '' } = props
  const canWrite = useMe().permissions.includes('chat.write')
  const room = useRecordRoom(id)
  const roomId = room?.id
  const [error, setError] = useState<unknown>()
  // Mất mạng lúc mở thì mở lại khi có mạng.
  const offline = useChat((state) => state.link === 'offline')
  // biome-ignore lint/correctness/useExhaustiveDependencies: chạy lại khi có mạng
  useEffect(() => {
    setError(undefined)
    return recordRoomsOf(engine).enter({ tableId, id }, setError)
  }, [engine, tableId, id, offline])
  const place = useMemo<Place | undefined>(
    () => (roomId ? { conversationId: roomId, threadId: null, topicId: null } : undefined),
    [roomId],
  )
  const jump = useMemo(
    () => (at && jumpKey ? { seq: Number(at), key: jumpKey } : undefined),
    [at, jumpKey],
  )
  if (!room || !place) {
    return (
      <ChatWall>
        {header}
        {error ? (
          <Txt tone="danger" style={{ textAlign: 'center', padding: 32 }}>
            {describeError(t, error)}
          </Txt>
        ) : (
          <ActivityIndicator color={accent} style={{ padding: 32 }} />
        )}
      </ChatWall>
    )
  }
  return (
    <RoomFrame
      conversation={room}
      place={place}
      jump={jump}
      header={header}
      placeholder={t('data.commentHere')}
      locked={canWrite ? undefined : t('data.readOnly')}
      empty={
        <View style={{ maxWidth: 300 }}>
          <Txt tone="muted" style={{ textAlign: 'center' }}>
            {t('data.noComments')}
          </Txt>
        </View>
      }
    />
  )
}
