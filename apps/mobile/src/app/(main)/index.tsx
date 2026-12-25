import { ListPane } from '../../features/list/list-pane'
import { NothingOpen } from '../../features/list/nothing-open'
import { usePanes } from '../../state/panes'

export default function Home() {
  return usePanes().wide ? <NothingOpen /> : <ListPane />
}
