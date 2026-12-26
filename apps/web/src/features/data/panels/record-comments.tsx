import { dataApi, describeError, openRecordRoom, type Place } from '@simple/chat-core'
import { Spinner } from '@simple/ui-web'
import { useEffect, useMemo, useState } from 'react'
import { useChat, useEngine } from '../../../app/chat-provider'
import { useLocale } from '../../../app/locale'
import { useMe } from '../../../app/session'
import { ActivityLine } from '../../chat/activity-line'
import { Composer } from '../../chat/composer'
import { MessageList } from '../../chat/message-list'
import { useActivity } from '../../chat/use-activity'
import { DropZone } from '../../files/drop-zone'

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
  // Chạy lại khi có bình luận mới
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

/** Bình luận của một dòng, dùng lại nguyên khung chat: gọi @, gửi file, thả cảm xúc, bot trả lời. */
export function RecordComments(props: Target & { quiet?: boolean }) {
  const { t } = useLocale()
  const engine = useEngine()
  const { tableId, id, quiet } = props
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
