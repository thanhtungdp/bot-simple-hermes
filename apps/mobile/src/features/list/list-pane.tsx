import { useWindowDimensions, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useChat, useEngine } from '../../state/chat'
import { useLocale } from '../../state/locale'
import { usePanes } from '../../state/panes'
import { useMe } from '../../state/session'
import { makeStyles } from '../../state/theme'
import { PersonFace } from '../../ui/faces'
import { Press } from '../../ui/press'
import { SearchBox } from '../../ui/search-box'
import { Txt } from '../../ui/text'
import { UpdateBar } from '../../ui/update-bar'
import { showTab } from '../home/use-tab'
import { ModeSwitch } from '../work/mode-switch'
import { NewThreadAny } from '../work/new-thread-button'
import { useWorking } from '../work/use-work'
import { WorkList } from '../work/work-list'
import { NewButton } from './new-menu'
import { RoomList } from './room-list'

/** Cột hẹp thì bỏ bớt ở đầu trang: ảnh của mình trước (đã có mục Cài đặt), rồi tới hình ở nút đổi chế độ. */
const FACE_FROM = 350
const ICONS_FROM = 290

const useStyles = makeStyles((look) => ({
  pane: { flex: 1, backgroundColor: look.pane },
  head: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingLeft: 14, paddingRight: 6 },
  gap: { flex: 1 },
  link: { backgroundColor: look.secondary, paddingVertical: 6, alignItems: 'center' },
}))

export function ListPane() {
  const { t } = useLocale()
  const me = useMe()
  const engine = useEngine()
  const styles = useStyles()
  const { top, left } = useSafeAreaInsets()
  const search = useChat((state) => state.search)
  const working = useWorking()
  const { width } = useWindowDimensions()
  const { wide, list } = usePanes()
  const room = wide ? list : width
  const link = useChat((state) => state.link)
  return (
    <View style={[styles.pane, { paddingTop: top + 6, paddingLeft: left }]}>
      <View style={styles.head}>
        {room >= FACE_FROM && (
          <Press round accessibilityLabel={t('settings.title')} onPress={() => showTab('settings')}>
            <PersonFace id={me.id} name={me.name} size={36} />
          </Press>
        )}
        <ModeSwitch icons={room >= ICONS_FROM} />
        <View style={styles.gap} />
        {working ? <NewThreadAny /> : <NewButton />}
      </View>
      <SearchBox
        label={t('chat.search')}
        value={search}
        onChange={(text) => engine.setSearch(text)}
      />
      {link === 'offline' && (
        <View style={styles.link} accessibilityLiveRegion="polite">
          <Txt size={13}>{t('network.offline')}</Txt>
        </View>
      )}
      <UpdateBar />
      {working ? <WorkList search={search} /> : <RoomList search={search} />}
    </View>
  )
}
