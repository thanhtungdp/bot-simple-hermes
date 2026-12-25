import { expect, it } from 'vitest'
import { libraryRows, PagedList } from './index'

const listOf = (all: string[]) =>
  new PagedList<string>({
    limit: 3,
    cursorOf: (id) => id,
    fetchPage: async (before) => ({
      items: all
        .toSorted()
        .toReversed()
        .filter((id) => !before || id < before)
        .slice(0, 3),
    }),
  })

it('tải từng trang, có mục mới thì ghép lên đầu mà không mất phần đã cuộn tới', async () => {
  const all = ['a', 'b', 'c', 'd', 'e']
  const list = listOf(all)
  await list.refresh()
  await Promise.all([list.more(), list.more()])
  expect(list.store.getState()).toMatchObject({ items: ['e', 'd', 'c', 'b', 'a'], hasMore: false })
  all.push('f')
  await list.refresh()
  expect(list.store.getState().items).toEqual(['f', 'e', 'd', 'c', 'b', 'a'])
  all.push('g', 'h', 'i', 'j')
  await list.refresh()
  expect(list.store.getState()).toMatchObject({ items: ['j', 'i', 'h'], hasMore: true })
})

it('xếp ảnh thành hàng, sang ngày khác thì có tiêu đề mới', () => {
  const image = (id: string, day: number) => ({
    ...{ conversationId: 'c', messageId: id, seq: 1, threadId: null, topicId: null },
    ...{ senderName: 'Mai', createdAt: new Date(2026, 11, day, 9).toISOString() },
    file: { id } as never,
  })
  const rows = libraryRows([image('4', 3), image('3', 3), image('2', 3), image('1', 2)], {
    ...{ tab: 'image', columns: 2, dayOf: (iso) => `${new Date(iso).getDate()}` },
  })
  expect(rows.map((row) => (row.type === 'images' ? row.items.length : row.type))).toEqual([
    ...['day', 2, 1],
    ...['day', 1],
  ])
})
