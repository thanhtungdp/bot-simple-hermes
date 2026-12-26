import { dataApi, describeError, openRecordRoom, type Place } from '@simple/chat-core'
import { type ReactNode, useEffect, useMemo, useState } from 'react'
import { ActivityIndicator, View } from 'react-native'
import { useChat, useEngine } from '../../state/chat'
import { useLocale } from '../../state/locale'
import { useMe } from '../../state/session'
import { useLook } from '../../state/theme'
import { Txt } from '../../ui/text'
import { ChatWall } from '../../ui/wall'
import { RoomFrame } from '../chat/room-frame'

interface Target {
  tableId: string
  id: string
}

/** Số bình luận. Đang mở phần bình luận thì đếm luôn các tin vừa tới. */
export function useCommentCount({ tableId, id }: Target): number {
  const [count, setCount] = useState(0)
  const seq = useChat(
    ({ rooms }) => Object.values(rooms).find(({ record }) => record?.id === id)?.lastSeq,
  )
  // biome-ignore lint/correctness/useExhaustiveDependencies: chạy lại khi có bình luận mới
  useEffect(() => {
    let current = true
    dataApi.commentCount(tableId, id).then(
      (next) => current && setCount(next),
      () => {},
    )
    return () => {
      current = false
    }
  }, [tableId, id, seq])
  return count
}

/** Bình luận của một dòng, dùng lại nguyên khung chat: gọi @, gửi ảnh, thả cảm xúc, bot trả lời. */
export function RecordComments(
  props: Target & { header: ReactNode; at: string | undefined; jumpKey: string | undefined },
) {
  const { t } = useLocale()
  const engine = useEngine()
  const { accent } = useLook()
  const { tableId, id, header, at, jumpKey = '' } = props
  const canWrite = useMe().permissions.includes('chat.write')
  const [roomId, setRoomId] = useState<string>()
  const [error, setError] = useState<unknown>()
  useEffect(() => {
    let opened: string | undefined
    let current = true
    const open = async () => {
      const found = await openRecordRoom(engine.store, tableId, id)
      if (!current) return
      opened = found
      setRoomId(found)
      await engine.open(found)
    }
    open().catch((failure) => current && setError(failure))
    return () => {
      current = false
      if (opened) engine.leave(opened)
    }
  }, [engine, tableId, id])
  const room = useChat(({ rooms }) => (roomId ? rooms[roomId] : undefined))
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
