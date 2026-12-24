import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres'
import pg from 'pg'
import * as schema from './schema/index'

export type Schema = typeof schema
export type Db = NodePgDatabase<Schema>
export type Tx = Parameters<Parameters<Db['transaction']>[0]>[0]

export interface Database {
  db: Db
  pool: pg.Pool
  close: () => Promise<void>
}

export function createDatabase(url: string, options: { max?: number } = {}): Database {
  const pool = new pg.Pool({
    connectionString: url,
    max: options.max ?? 20,
    connectionTimeoutMillis: 5_000,
    statement_timeout: 30_000,
  })
  // PostgreSQL cắt kết nối (khởi động lại, khôi phục dữ liệu) thì câu lệnh đang chạy tự báo lỗi.
  // Không nghe sự kiện này, Node sẽ tắt cả tiến trình.
  const ignore = () => {}
  pool.on('error', ignore)
  pool.on('connect', (client) => client.on('error', ignore))
  return { db: drizzle(pool, { schema }), pool, close: () => pool.end() }
}
