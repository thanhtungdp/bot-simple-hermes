import { conceal, type FileSource, type LocalDb, type PendingMessage } from '@simple/chat-core'
import type { Conversation, Message } from '@simple/contracts'
import { deleteDatabaseAsync, openDatabaseAsync } from 'expo-sqlite'
import { dropFile, keepFile } from './outbox-files'

const VERSION = 1
const nameFor = (userId: string) => `simple-${userId}.db`

const SCHEMA = `
  CREATE TABLE conversations (id TEXT PRIMARY KEY, place INTEGER NOT NULL, body TEXT NOT NULL);
  CREATE TABLE messages (
    room TEXT NOT NULL, seq INTEGER NOT NULL, expires TEXT, body TEXT NOT NULL,
    PRIMARY KEY (room, seq)
  ) WITHOUT ROWID;
  CREATE INDEX messages_expires ON messages (expires) WHERE expires IS NOT NULL;
  CREATE TABLE pending (id TEXT PRIMARY KEY, made TEXT NOT NULL, body TEXT NOT NULL);
  CREATE TABLE files (id TEXT PRIMARY KEY, body TEXT NOT NULL);
  CREATE TABLE meta (id TEXT PRIMARY KEY, body TEXT);
`

/** Thêm sau bản đầu tiên. Không tăng VERSION, vì tăng là xóa cả tin chưa gửi. */
const SNAPSHOTS = `
  CREATE TABLE IF NOT EXISTS snapshots (id TEXT PRIMARY KEY, at INTEGER NOT NULL, body TEXT NOT NULL);
`

interface Row {
  body: string
}
const startingWith = (prefix: string): [string, string] => [prefix, `${prefix}\uffff`]
const read = <T>(rows: Row[]) => rows.map(({ body }) => JSON.parse(body) as T)

/** Bản sao trên máy, nằm trong SQLite. Đọc năm mươi tin chỉ mất vài mili giây. */
export async function openLocalDb(userId: string): Promise<LocalDb> {
  const db = await openDatabaseAsync(nameFor(userId))
  await db.execAsync('PRAGMA journal_mode = WAL; PRAGMA synchronous = NORMAL;')
  const found = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version')
  if (found?.user_version !== VERSION) {
    await db.execAsync(`
      DROP TABLE IF EXISTS conversations; DROP TABLE IF EXISTS messages;
      DROP TABLE IF EXISTS pending; DROP TABLE IF EXISTS files; DROP TABLE IF EXISTS meta;
      ${SCHEMA} PRAGMA user_version = ${VERSION};
    `)
  }
  await db.execAsync(SNAPSHOTS)
  /** Mọi lần ghi xếp hàng, vì hai giao dịch không được lồng nhau. */
  let queue: Promise<unknown> = Promise.resolve()
  const write = <T>(task: () => Promise<T>): Promise<T> => {
    const next = queue.then(task, task)
    queue = next.catch(() => {})
    return next
  }

  const putMessages = async (items: Message[]) => {
    const put = await db.prepareAsync('INSERT OR REPLACE INTO messages VALUES (?, ?, ?, ?)')
    try {
      for (const item of items) {
        const { conversationId, seq, expiresAt } = item
        await put.executeAsync(conversationId, seq, expiresAt, JSON.stringify(item))
      }
    } finally {
      await put.finalizeAsync()
    }
  }

  return {
    conversations: async () =>
      read<Conversation>(await db.getAllAsync('SELECT body FROM conversations ORDER BY place')),
    saveConversations: (items) =>
      write(() =>
        db.withTransactionAsync(async () => {
          await db.runAsync('DELETE FROM conversations')
          for (const [place, item] of items.entries()) {
            const body = JSON.stringify(item)
            await db.runAsync('INSERT INTO conversations VALUES (?, ?, ?)', item.id, place, body)
          }
        }),
      ),
    async recentMessages(conversationId, limit) {
      const rows = await db.getAllAsync<Row>(
        'SELECT body FROM messages WHERE room = ? ORDER BY seq DESC LIMIT ?',
        conversationId,
        limit,
      )
      const items = read<Message>(rows)
      const gap = items.findIndex((item, i) => i > 0 && items[i - 1]?.seq !== item.seq + 1)
      return (gap < 0 ? items : items.slice(0, gap)).reverse()
    },
    saveMessages: (items) =>
      items.length === 0
        ? Promise.resolve()
        : write(() => db.withTransactionAsync(() => putMessages(items))),
    trimMessages: (conversationId, keep) =>
      write(async () => {
        await db.runAsync(
          `DELETE FROM messages WHERE room = ?1 AND seq <=
             (SELECT seq FROM messages WHERE room = ?1 ORDER BY seq DESC LIMIT 1 OFFSET ?2)`,
          conversationId,
          keep,
        )
      }),
    forgetIfRestored: (history) =>
      write(async () => {
        const known = await db.getFirstAsync<{ body: string | null }>(
          "SELECT body FROM meta WHERE id = 'history'",
        )
        if ((known?.body ?? null) === history) return false
        await db.withTransactionAsync(async () => {
          await db.runAsync('DELETE FROM messages')
          await db.runAsync('DELETE FROM snapshots')
          await db.runAsync("INSERT OR REPLACE INTO meta VALUES ('history', ?)", history)
        })
        return true
      }),
    eraseExpired: () =>
      write(async () => {
        const due = await db.getAllAsync<Row>(
          'SELECT body FROM messages WHERE expires <= ?',
          new Date().toISOString(),
        )
        if (due.length === 0) return
        await db.withTransactionAsync(() => putMessages(read<Message>(due).map(conceal)))
      }),
    clearMessages: (conversationId) =>
      write(async () => {
        await db.runAsync('DELETE FROM messages WHERE room = ?', conversationId)
      }),
    pending: async () =>
      read<PendingMessage>(await db.getAllAsync('SELECT body FROM pending ORDER BY made')),
    savePending: (item) =>
      write(() =>
        db.runAsync(
          'INSERT OR REPLACE INTO pending VALUES (?, ?, ?)',
          item.clientId,
          item.createdAt,
          JSON.stringify(item),
        ),
      ),
    deletePending: (clientId) =>
      write(async () => {
        await db.runAsync('DELETE FROM pending WHERE id = ?', clientId)
      }),
    async blob(key) {
      const row = await db.getFirstAsync<Row>('SELECT body FROM files WHERE id = ?', key)
      return row ? (JSON.parse(row.body) as FileSource) : undefined
    },
    saveBlob: async (key, file) => {
      const kept = await keepFile(key, file)
      const body = JSON.stringify(kept)
      await write(() => db.runAsync('INSERT OR REPLACE INTO files VALUES (?, ?)', key, body))
    },
    deleteBlob: async (key) => {
      dropFile(key)
      await write(() => db.runAsync('DELETE FROM files WHERE id = ?', key))
    },
    async snapshots(prefix) {
      const rows = await db.getAllAsync<Row & { id: string }>(
        'SELECT id, body FROM snapshots WHERE id >= ? AND id < ?',
        ...startingWith(prefix),
      )
      return new Map(rows.map(({ id, body }) => [id, body]))
    },
    saveSnapshot: (key, body) =>
      write(() =>
        db.runAsync('INSERT OR REPLACE INTO snapshots VALUES (?, ?, ?)', key, Date.now(), body),
      ),
    dropSnapshots: (prefix) =>
      write(() =>
        db.runAsync('DELETE FROM snapshots WHERE id >= ? AND id < ?', ...startingWith(prefix)),
      ),
    trimSnapshots: (prefix, keep) =>
      write(() =>
        db.runAsync(
          `DELETE FROM snapshots WHERE id IN (SELECT id FROM snapshots
             WHERE id >= ? AND id < ? ORDER BY at DESC LIMIT -1 OFFSET ?)`,
          ...startingWith(prefix),
          keep,
        ),
      ),
    close: () => void write(() => db.closeAsync()),
  }
}

export const wipeLocalDb = (userId: string) => deleteDatabaseAsync(nameFor(userId)).catch(() => {})
