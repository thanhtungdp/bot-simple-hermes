import { api } from '@simple/chat-core'
import { router, useLocalSearchParams } from 'expo-router'
import { useMemo, useState } from 'react'
import { useAct } from '../../lib/act'
import { useTask } from '../../lib/use-task'
import { useChat } from '../../state/chat'
import { useLocale } from '../../state/locale'
import { Button } from '../../ui/button'
import { BottomBar, Screen } from '../../ui/screen'
import { Txt } from '../../ui/text'
import { ContactList } from '../people/contact-list'
import { PickedStrip } from '../people/picked-strip'
import { toggled } from '../people/toggled'
import { type Contact, idsOf, useContacts } from '../people/use-contacts'

/** Thêm người và bot vào kênh. */
export function AddMembersScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const { t } = useLocale()
  const act = useAct()
  const { busy, run } = useTask()
  const agents = useChat((state) => state.conversations.find((room) => room.id === id)?.agents)
  const members = useChat((state) => state.members[id])
  const present = useMemo(
    () => new Set([...(agents ?? []), ...(members ?? [])].map((item) => item.id)),
    [agents, members],
  )
  const contacts = useContacts(present)
  const [picked, setPicked] = useState<readonly Contact[]>([])
  const toggle = (item: Contact) => setPicked(toggled(item))
  const add = () =>
    run(() =>
      act(async () => {
        await api.changeMembers(id, {
          addUsers: idsOf(picked, 'person'),
          addAgents: idsOf(picked, 'agent'),
        })
        router.back()
      }),
    )
  return (
    <Screen fill title={t('channel.add')}>
      <ContactList
        {...contacts}
        picked={picked}
        busy={busy}
        onPress={toggle}
        empty={t('channel.nobodyLeft')}
        bottom={12}
        lead={
          <Txt size={14} tone="muted" style={{ paddingHorizontal: 16, paddingTop: 4 }}>
            {t('channel.addHint')}
          </Txt>
        }
      />
      <BottomBar>
        <PickedStrip picked={picked} onRemove={toggle} />
        <Button loading={busy} disabled={picked.length === 0} onPress={add}>
          {picked.length > 0 ? `${t('channel.add')} (${picked.length})` : t('channel.add')}
        </Button>
      </BottomBar>
    </Screen>
  )
}
