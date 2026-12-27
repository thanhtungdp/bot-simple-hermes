import {
  type ChartStore,
  type ChartView,
  type Holder,
  holderFinder,
  type PageState,
} from '@simple/chat-core'
import { createStore } from 'zustand/vanilla'
import { type ChartModel, createUi } from '../features/chart/chart-context'
import { appState, post } from './bridge'

/**
 * Bản sao sơ đồ nằm trong trang. Sửa thì hiện ngay ở đây rồi báo cho app, còn lưu lên máy chủ, hoàn tác
 * và công bố là việc của app.
 */
export function createMirror() {
  const store = createStore<ChartView>(() => ({
    chart: undefined,
    failed: undefined,
    past: [],
    saving: 'saved',
  }))
  const ui = createUi(false)
  let rev = 0
  /** Đang nhận từ app, đừng báo ngược lại. */
  let hearing = false

  const put = (shown: PageState['chart'] & object) =>
    store.setState({
      chart: {
        live: shown.shown,
        draft: shown.shown,
        holders: [],
        version: shown.rev,
        publishedAt: null,
      },
    })
  const hear = (now: Partial<PageState>, before: Partial<PageState>) => {
    hearing = true
    const { chart, opened = null, top = 0, bottom = 0 } = now
    if (chart && chart !== before.chart) {
      rev = chart.rev
      put(chart)
      ui.setState({ editing: chart.editing })
    }
    ui.setState({ opened, hidden: { top, bottom } })
    hearing = false
  }
  appState.subscribe(hear)
  ui.subscribe(({ opened }, before) => {
    if (!hearing && opened !== before.opened) post({ type: 'open', seatId: opened })
  })

  const nothing = async () => {}
  const model: ChartStore = {
    store,
    change: (draft, group) => {
      const { chart } = store.getState()
      if (!chart || draft === chart.draft) return
      put({ rev, shown: draft, editing: true })
      post({ type: 'change', rev, draft, ...(group && { group }) })
    },
    undo: () => post({ type: 'undo' }),
    load: nothing,
    flush: nothing,
    publish: nothing,
    hear: () => {},
  }
  const app: NonNullable<ChartModel['app']> = {
    say: (text) => post({ type: 'say', text }),
    menu: (box) => post({ type: 'menu', box }),
    pick: (holderId) => post({ type: 'pick', holderId }),
  }
  return { model, ui, app }
}

/** Ảnh nào app chưa gửi tới thì tạm hiện chữ cái đầu của tên hoặc hình khối của bot. */
export function withFaces(holders: Holder[], images: Record<string, string>) {
  const directory = holders.map((holder) => ({
    ...holder,
    avatar: (holder.avatar && images[holder.avatar]) || null,
  }))
  return { directory, holderOf: holderFinder(directory) }
}
