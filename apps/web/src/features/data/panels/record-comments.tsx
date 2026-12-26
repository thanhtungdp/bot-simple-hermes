import { describeError, type Place, type RecordTarget, recordRoomsOf } from '@simple/chat-core'
import { Spinner } from '@simple/ui-web'
import { useEffect, useMemo, useState } from 'react'
import { useStore } from 'zustand'
import { useChat, useEngine } from '../../../app/chat-provider'
import { useLocale } from '../../../app/locale'
import { useMe } from '../../../app/session'
import { ActivityLine } from '../../chat/activity-line'
import { Composer } from '../../chat/composer'
import { MessageList } from '../../chat/message-list'
import { useActivity } from '../../chat/use-activity'
import { DropZone } from '../../files/drop-zone'

const useRecordRoom = (id: string) =>
  useChat(({ rooms }) => Object.values(rooms).find(({ record }) => record?.id === id))

/** Số bình luận. Mở trang của dòng là lấy sẵn luôn các bình luận mới nhất. */
export function useCommentCount({ tableId, id }: RecordTarget): number {
  const rooms = recordRoomsOf(useEngine())
  const seq = useRecordRoom(id)?.lastSeq
  useEffect(() => void rooms.look({ tableId, id }), [rooms, tableId, id])
  useEffect(() => void rooms.recount({ tableId, id }), [rooms, tableId, id, seq])
  return useStore(rooms.counts, (counts) => counts[id] ?? 0)
}

/** Bình luận của một dòng, dùng lại nguyên khung chat: gọi @, gửi file, thả cảm xúc, bot trả lời. */
export function RecordComments(props: RecordTarget & { quiet?: boolean }) {
  const { t } = useLocale()
  const engine = useEngine()
  const { tableId, id, quiet } = props
  const room = useRecordRoom(id)
  const roomId = room?.id
  const [error, setError] = useState<unknown>()
  // Mất mạng lúc mở thì mở lại khi có mạng.
  const offline = useChat((state) => state.link === 'offline')
  useEffect(() => {
    setError(undefined)
    return recordRoomsOf(engine).enter({ tableId, id }, setError)
  }, [engine, tableId, id, offline])
  if (error) return <p className="px-5 text-danger">{describeError(t, error)}</p>
  if (!roomId) {
    return (
      <div className="grid flex-1 place-items-center text-accent">
        <Spinner size={28} />
      </div>
    )
  }
  return <Room id={roomId} quiet={quiet} />
}

function Room({ id, quiet }: { id: string; quiet: boolean | undefined }) {
  const { t } = useLocale()
  const canWrite = useMe().permissions.includes('chat.write')
  const room = useChat(({ rooms }) => rooms[id])
  const place = useMemo<Place>(() => ({ conversationId: id, threadId: null, topicId: null }), [id])
  const activity = useActivity({ conversationId: id })
  if (!room) return null
  return (
    <DropZone inside place={place} wallpaper={null}>
      <MessageList
        conversation={room}
        place={place}
        empty={<p className="max-w-72">{t('data.noComments')}</p>}
      />
      {activity && (
        <div className="px-5 pt-1">
          <ActivityLine activity={activity}>{null}</ActivityLine>
        </div>
      )}
      {canWrite && (
        <Composer
          conversation={room}
          place={place}
          placeholder={t('data.commentHere')}
          quiet={quiet}
        />
      )}
    </DropZone>
  )
}
