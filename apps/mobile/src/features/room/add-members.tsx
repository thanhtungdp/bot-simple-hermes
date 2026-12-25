import { api } from '@simple/chat-core'
import type { Conversation } from '@simple/contracts'
import { searchKey } from '@simple/i18n'
import { useState } from 'react'
import { View } from 'react-native'
import { useAct } from '../../lib/act'
import { useTask } from '../../lib/use-task'
import { useChat } from '../../state/chat'
import { useLocale } from '../../state/locale'
import { makeStyles, OnSelected, useLook } from '../../state/theme'
import { Button } from '../../ui/button'
import { BotFace, PersonFace } from '../../ui/faces'
import { Field } from '../../ui/field'
import { Icon } from '../../ui/icon'
import { Press } from '../../ui/press'
import { Sheet } from '../../ui/sheet'
import { Txt } from '../../ui/text'

const useStyles = makeStyles((look) => ({
  page: { paddingHorizontal: 22, gap: 10 },
  row: {
    minHeight: 54,
    borderRadius: 14,
    paddingHorizontal: 6,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  on: { backgroundColor: look.selected },
  name: { flex: 1 },
}))

/** Thêm người và bot vào kênh. */
export function AddMembers({
  conversation,
  present,
  onClose,
}: {
  conversation: Conversation
  present: ReadonlySet<string>
  onClose: () => void
}) {
  const { t } = useLocale()
  const act = useAct()
  const { selectedAccent } = useLook()
  const styles = useStyles()
  const { busy, run } = useTask()
  const agents = useChat((state) => state.agents)
  const people = useChat((state) => state.people)
  const [search, setSearch] = useState('')
  const [picked, setPicked] = useState<ReadonlySet<string>>(new Set())
  const free = <T extends { id: string }>(list: T[]) => list.filter(({ id }) => !present.has(id))
  const bots = free(agents.filter(({ enabled }) => enabled))
  const persons = free(Object.values(people))
  const key = searchKey(search.trim())
  const found = ({ name }: { name: string }) => searchKey(name).includes(key)
  const toggle = (id: string) => {
    const next = new Set(picked)
    if (!next.delete(id)) next.add(id)
    setPicked(next)
  }
  const chosen = (list: { id: string }[]) => list.flatMap(({ id }) => (picked.has(id) ? id : []))
  const add = () =>
    run(() =>
      act(async () => {
        await api.changeMembers(conversation.id, {
          addUsers: chosen(persons),
          addAgents: chosen(bots),
        })
        onClose()
      }),
    )
  const rows = [
    ...bots.filter(found).map(({ id, name, color, shape }) => ({
      id,
      name,
      face: <BotFace color={color} shape={shape} size={36} />,
    })),
    ...persons.filter(found).map(({ id, name }) => ({
      id,
      name,
      face: <PersonFace id={id} name={name} size={36} />,
    })),
  ]
  return (
    <Sheet title={t('channel.add')} onClose={onClose}>
      <View style={styles.page}>
        <Txt size={14} tone="muted">
          {t('channel.addHint')}
        </Txt>
        <Field label={t('channel.find')} value={search} onChangeText={setSearch} />
        <Button loading={busy} disabled={picked.size === 0} onPress={add}>
          {picked.size > 0 ? `${t('channel.add')} (${picked.size})` : t('channel.add')}
        </Button>
        {bots.length + persons.length === 0 && <Txt tone="muted">{t('channel.nobodyLeft')}</Txt>}
        {rows.map(({ id, name, face }) => {
          const on = picked.has(id)
          return (
            <Press
              key={id}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: on }}
              onPress={() => toggle(id)}
              style={[styles.row, on && styles.on]}
            >
              <OnSelected when={on}>
                {face}
                <Txt weight={600} numberOfLines={1} style={styles.name}>
                  {name}
                </Txt>
                {on && <Icon name="check" size={18} color={selectedAccent} />}
              </OnSelected>
            </Press>
          )
        })}
      </View>
    </Sheet>
  )
}
