import { Home } from '../../features/home/home'
import { NothingOpen } from '../../features/list/nothing-open'
import { usePanes } from '../../state/panes'

export default function Root() {
  return usePanes().wide ? <NothingOpen /> : <Home />
}
