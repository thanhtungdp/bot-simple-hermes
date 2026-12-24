import { randomBytes } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { runMigrations } from '@simple/db'
import pg from 'pg'
import type { TestProject } from 'vitest/node'

declare module 'vitest' {
  interface ProvidedContext {
    databaseUrl: string
  }
}

const ADMIN_URL =
  process.env.TEST_DATABASE_URL ?? 'postgresql://postgres:postgres@localhost:5432/postgres'

/** Mỗi lần chạy dùng một cơ sở dữ liệu tạm, xong thì xóa. */
export default async function setup(project: TestProject) {
  const name = `simple_test_${randomBytes(4).toString('hex')}`
  const admin = new pg.Client({ connectionString: ADMIN_URL })
  await admin.connect()
  await admin.query(`create database ${name}`)

  const url = new URL(ADMIN_URL)
  url.pathname = `/${name}`
  await runMigrations(
    url.href,
    fileURLToPath(new URL('../../../packages/db/migrations', import.meta.url)),
  )
  project.provide('databaseUrl', url.href)

  return async () => {
    await admin.query(`drop database ${name} with (force)`)
    await admin.end()
  }
}
