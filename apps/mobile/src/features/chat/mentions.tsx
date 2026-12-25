import type { Conversation, Mentionable } from '@simple/contracts'
import { searchKey } from '@simple/i18n'
import { useMemo } from 'react'
import { ScrollView } from 'react-native'
import { useChat } from '../../state/chat'
import { useLocale } from '../../state/locale'
import { useMe } from '../../state/session'
import { makeStyles } from '../../state/theme'
import { BotFace, PersonFace } from '../../ui/faces'
import { Press } from '../../ui/press'
import { Txt } from '../../ui/text'

const SHOWN = 8
/** Từ dấu @ gần nhất tới con trỏ. Tên có dấu cách nên không dừng ở dấu cách. */
const TYPING = /(?:^|[^\p{L}\p{N}_])@([^@\n]{0,40})$/u

const useStyles = makeStyles((look) => ({
  menu: {
    maxHeight: 232,
    marginBottom: 6,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: look.line,
    backgroundColor: look.surface,
  },
  row: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 12,
  },
}))

/** Gợi ý người và bot khi gõ @ trong nhóm. */
export function useMentions(conversation: Conversation, text: string, caret: number) {
  const me = useMe()
  const members = useChat((state) => state.members[conversation.id])
  const people = useMemo<Mentionable[]>(
    () =>
      conversation.kind === 'channel'
        ? [
            ...conversation.agents.map(({ id, name }) => ({ kind: 'agent' as const, id, name })),
            ...(members ?? [])
              .filter(({ id }) => id !== me.id)
              .map(({ id, name }) => ({ kind: 'user' as const, id, name })),
          ]
        : [],
    [conversation, members, me.id],
  )
  const typed = people.length > 0 ? TYPING.exec(text.slice(0, caret))?.[1] : undefined
  if (typed === undefined) return { options: [], put: () => ({ text, caret }) }
  const key = searchKey(typed)
  return {
    options: people.filter(({ name }) => searchKey(name).includes(key)).slice(0, SHOWN),
    /** Chữ mới sau khi chọn một tên, và chỗ đặt con trỏ. */
    put: ({ name }: Mentionable) => {
      const before = `${text.slice(0, caret - typed.length - 1)}@${name} `
      return { text: before + text.slice(caret).trimStart(), caret: before.length }
    },
  }
}

export function MentionMenu(props: {
  conversation: Conversation
  options: Mentionable[]
  onPick: (target: Mentionable) => void
}) {
  const { t } = useLocale()
  const styles = useStyles()
  const { conversation, options, onPick } = props
  if (options.length === 0) return null
  return (
    <ScrollView
      accessibilityLabel={t('mention.label')}
      keyboardShouldPersistTaps="always"
      style={styles.menu}
    >
      {options.map((option) => {
        const look = conversation.agents.find((agent) => agent.id === option.id)
        return (
          <Press key={option.id} onPress={() => onPick(option)} style={styles.row}>
            {look ? (
              <BotFace color={look.color} shape={look.shape} avatar={look.avatar} size={30} />
            ) : (
              <PersonFace id={option.id} name={option.name} size={30} />
            )}
            <Txt weight={600}>{option.name}</Txt>
            {look && (
              <Txt size={14} tone="muted" numberOfLines={1} style={{ flex: 1 }}>
                {look.role}
              </Txt>
            )}
          </Press>
        )
      })}
    </ScrollView>
  )
}
