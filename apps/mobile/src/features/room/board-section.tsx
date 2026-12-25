import { api } from '@simple/chat-core'
import type { BoardItem, BoardKind } from '@simple/contracts'
import { momentLabel, previewOf } from '@simple/i18n'
import { useState } from 'react'
import { View } from 'react-native'
import { useAct } from '../../lib/act'
import { useConfirm } from '../../lib/confirm'
import { useGo } from '../../lib/go'
import { useChat } from '../../state/chat'
import { useLocale } from '../../state/locale'
import { useMe } from '../../state/session'
import { makeStyles, useLook } from '../../state/theme'
import { Button, IconButton } from '../../ui/button'
import { Icon, type IconName } from '../../ui/icon'
import { Press } from '../../ui/press'
import { Txt } from '../../ui/text'
import { BoardForm, type FormKind } from './board-form'
import { Poll } from './poll'
import { Section } from './section'

const NOTHING: never[] = []
const ICONS: Record<BoardKind, IconName> = {
  pin: 'pin',
  note: 'file',
  poll: 'poll',
  reminder: 'clock',
}
const KINDS: FormKind[] = ['reminder', 'note', 'poll']

const useStyles = makeStyles((look) => ({
  buttons: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 4 },
  item: { borderRadius: 16, paddingLeft: 12, paddingVertical: 8, backgroundColor: look.row },
  line: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  icon: { marginTop: 3 },
  words: { flex: 1 },
  done: { opacity: 0.6 },
  poll: { paddingRight: 12, paddingTop: 6 },
}))

function Item({ item, onRemove }: { item: BoardItem; onRemove: (() => void) | undefined }) {
  const { t, locale } = useLocale()
  const go = useGo()
  const { accent } = useLook()
  const styles = useStyles()
  const { kind, text, message, dueAt, done, createdBy, conversationId } = item
  const detail = dueAt
    ? `${momentLabel(dueAt, locale)}${done ? ` · ${t('board.reminded')}` : ''}`
    : (message?.senderName ?? createdBy?.name)
  // Tin ghim hiện dạng chữ thường, bỏ các dấu định dạng.
  const pinned = text ? previewOf({ text, files: [] }, t) : t('board.pinnedFile')
  return (
    <View style={styles.item}>
      <View style={styles.line}>
        <View style={styles.icon}>
          <Icon name={ICONS[kind]} size={16} color={accent} />
        </View>
        <Press
          disabled={!message}
          onPress={
            message ? () => go.message({ ...message, conversationId }, message.seq) : undefined
          }
          style={[styles.words, done && styles.done]}
        >
          <Txt weight={kind === 'poll' ? 600 : 400} {...(kind === 'pin' && { numberOfLines: 3 })}>
            {kind === 'pin' ? pinned : text}
          </Txt>
          {detail && (
            <Txt size={13} tone="muted">
              {detail}
            </Txt>
          )}
        </Press>
        {onRemove && (
          <IconButton
            icon="close"
            label={t(kind === 'pin' ? 'board.unpin' : 'common.delete')}
            onPress={onRemove}
          />
        )}
      </View>
      {kind === 'poll' && (
        <View style={styles.poll}>
          <Poll item={item} />
        </View>
      )}
    </View>
  )
}

/** Nhắc hẹn, ghi chú, bình chọn và tin ghim của cả nhóm. */
export function BoardSection({ conversationId }: { conversationId: string }) {
  const { t } = useLocale()
  const me = useMe()
  const act = useAct()
  const confirm = useConfirm()
  const styles = useStyles()
  const items = useChat((state) => state.board[conversationId]) ?? NOTHING
  const [adding, setAdding] = useState<FormKind>()
  const canWrite = me.permissions.includes('chat.write')
  const isAdmin = me.permissions.includes('users.manage')
  const remove = ({ id, kind, text }: BoardItem) => {
    const go = () => void act(() => api.removeFromBoard(id))
    if (kind === 'pin') return go()
    confirm({
      title: t('board.removeTitle'),
      body: text,
      action: t('common.delete'),
      onConfirm: go,
    })
  }
  return (
    <Section title={t('board.title')} icon="pin" count={items.length} startOpen>
      {canWrite && (
        <View style={styles.buttons}>
          {KINDS.map((kind) => (
            <Button
              key={kind}
              small
              variant="secondary"
              icon={ICONS[kind]}
              onPress={() => setAdding(kind)}
            >
              {t(`board.${kind}`)}
            </Button>
          ))}
        </View>
      )}
      {items.length === 0 && (
        <Txt size={14} tone="muted">
          {t('board.empty')}
        </Txt>
      )}
      {items.map((item) => {
        const mine = item.kind === 'pin' || item.createdBy?.id === me.id || isAdmin
        return (
          <Item
            key={item.id}
            item={item}
            onRemove={canWrite && mine ? () => remove(item) : undefined}
          />
        )
      })}
      {adding && (
        <BoardForm
          kind={adding}
          conversationId={conversationId}
          onClose={() => setAdding(undefined)}
        />
      )}
    </Section>
  )
}
