import { LegendList } from '@legendapp/list/react-native'
import {
  api,
  type ForwardSource,
  type ForwardTarget,
  forwardTargets,
  sendForward,
  toggledTarget,
} from '@simple/chat-core'
import { MAX_FORWARD_TARGETS, MAX_MESSAGE_LENGTH } from '@simple/contracts/limits'
import { searchKey } from '@simple/i18n'
import { router, useLocalSearchParams } from 'expo-router'
import { useMemo, useState } from 'react'
import { View } from 'react-native'
import { useAct } from '../../lib/act'
import { useTask } from '../../lib/use-task'
import { useChat, useEngine } from '../../state/chat'
import { useLocale } from '../../state/locale'
import { useMe } from '../../state/session'
import { makeStyles } from '../../state/theme'
import { Button } from '../../ui/button'
import { Field } from '../../ui/field'
import { BottomBar, Screen } from '../../ui/screen'
import { SearchBox } from '../../ui/search-box'
import { Txt } from '../../ui/text'
import { ModalToaster, toast } from '../../ui/toast'
import { TARGET_ROW, TargetRow } from './target-row'

const useStyles = makeStyles(() => ({
  fill: { flex: 1 },
  empty: { padding: 24, textAlign: 'center' },
  names: { paddingHorizontal: 4, paddingBottom: 8 },
  send: { flexDirection: 'row', alignItems: 'center', gap: 10 },
}))

/** Danh sách được chụp lại lúc mở, để tin mới tới không làm các dòng đổi chỗ dưới ngón tay. */
function useTargets(from: string) {
  const me = useMe()
  const { store } = useEngine()
  const [conversations] = useState(() => store.getState().conversations)
  const agents = useChat((state) => state.agents)
  const people = useChat((state) => state.people)
  return useMemo(
    () => forwardTargets({ conversations, agents, people }, me.id, from),
    [conversations, agents, people, me.id, from],
  )
}

/** Chọn nơi nhận, thêm lời nhắn nếu muốn, rồi gửi một lượt. */
export function ForwardScreen() {
  const { id, kind, from } = useLocalSearchParams<{
    id: string
    kind: ForwardSource['kind']
    from: string
  }>()
  const { t } = useLocale()
  const engine = useEngine()
  const act = useAct()
  const styles = useStyles()
  const { busy, run } = useTask()
  const targets = useTargets(from)
  const [search, setSearch] = useState('')
  const [picked, setPicked] = useState<readonly ForwardTarget[]>([])
  const [note, setNote] = useState('')
  // Giữ nguyên khi thử lại, để không nơi nào nhận hai lần.
  const [clientId] = useState(() => crypto.randomUUID())
  const shown = useMemo(() => {
    const key = searchKey(search.trim())
    return key ? targets.filter((item) => item.key.includes(key)) : targets
  }, [targets, search])
  const chosen = useMemo(() => new Set(picked.map((item) => item.id)), [picked])
  const toggle = (item: ForwardTarget) => {
    const next = toggledTarget(picked, item)
    if (next) setPicked(next)
    else toast(t('forward.tooMany', { count: MAX_FORWARD_TARGETS }))
  }
  const send = () =>
    run(() =>
      act(async () => {
        const source = { kind, id, conversationId: from }
        await sendForward({ engine, api }, { source, targets: picked, note, clientId })
        router.back()
        toast(t('forward.done'))
      }),
    )
  return (
    <Screen fill title={t('message.forward')}>
      <SearchBox label={t('forward.find')} value={search} onChange={setSearch} />
      <LegendList
        style={styles.fill}
        data={shown}
        extraData={chosen}
        keyExtractor={(item) => item.id}
        getFixedItemSize={() => TARGET_ROW}
        recycleItems
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={{ paddingBottom: 12 }}
        ListEmptyComponent={
          <Txt tone="muted" style={styles.empty}>
            {t('chat.noResult')}
          </Txt>
        }
        renderItem={({ item }) => (
          <TargetRow item={item} on={chosen.has(item.id)} disabled={busy} onToggle={toggle} />
        )}
      />
      <BottomBar>
        {picked.length > 0 && (
          <Txt size={14} weight={600} tone="accent" numberOfLines={1} style={styles.names}>
            {picked.map(({ name }) => name).join(', ')}
          </Txt>
        )}
        <View style={styles.send}>
          <View style={styles.fill}>
            <Field
              bare
              label={t('forward.note')}
              placeholder={t('forward.note')}
              autoCapitalize="sentences"
              maxLength={MAX_MESSAGE_LENGTH}
              value={note}
              onChangeText={setNote}
            />
          </View>
          <Button loading={busy} disabled={picked.length === 0} onPress={send}>
            {picked.length > 1 ? `${t('chat.send')} (${picked.length})` : t('chat.send')}
          </Button>
        </View>
      </BottomBar>
      {kind === 'file' && <ModalToaster />}
    </Screen>
  )
}
