import { execFileSync } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { mkdir, readdir, readFile, rename, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { ROLE_PERMISSIONS, type System } from '@simple/contracts'
import { runMigrations, users } from '@simple/db'
import pg from 'pg'
import { afterAll, beforeAll, beforeEach, expect, inject, it, vi } from 'vitest'
import { createHarness, type Harness } from '../../../test/harness'
import { createShop } from '../../../test/tables-kit'
import { createBackup, listBackups } from './backup/backups'
import { backupNight, createMaintenance } from './maintenance'
import { readTask, writeTask } from './state-files'

/** Phiên bản pg_dump trên máy phải bằng PostgreSQL. Không khớp thì mượn công cụ trong Docker. */
const DOCKER_TOOLS =
  'docker run --rm -i --network host -e PGHOST -e PGPORT -e PGUSER -e PGPASSWORD -e PGDATABASE postgres:19-alpine'
const localTools = () => {
  try {
    return execFileSync('pg_dump', ['--version']).toString().includes(' 19')
  } catch {
    return false
  }
}

const name = `simple_restore_${randomBytes(4).toString('hex')}`
let admin: pg.Client
let h: Harness
let token: string
const pause = vi.fn(async () => {})
const restart = vi.fn()

// Khôi phục thay cả cơ sở dữ liệu, nên phải chạy trên một cái riêng.
beforeAll(async () => {
  admin = new pg.Client({ connectionString: inject('databaseUrl') })
  await admin.connect()
  await admin.query(`create database ${name}`)
  const url = new URL(inject('databaseUrl'))
  url.pathname = `/${name}`
  await runMigrations(url.href, 'packages/db/migrations'.replace(/^/, '../../'))
  h = await createHarness({
    DATABASE_URL: url.href,
    PG_TOOLS_PREFIX: localTools() ? '' : DOCKER_TOOLS,
    UPDATE_CHECK_URL: 'http://127.0.0.1:1/',
  })
  token = (await h.createUser()).token
}, 60_000)
afterAll(async () => {
  await h.close()
  await admin.query(`drop database ${name} with (force)`)
  await admin.end()
})

const maintain = () => createMaintenance(h.services, h.log, { pause, restart })
const system = async (): Promise<System> => (await h.call(token, 'GET', '/v1/system')).body
beforeEach(() => vi.clearAllMocks())

it('2 giờ sáng theo giờ địa phương mới sang đêm sao lưu mới', () => {
  const night = (iso: string) => backupNight(new Date(iso), 'Asia/Ho_Chi_Minh')
  expect(night('2026-12-24T18:59:00Z')).toBe('2026-12-24')
  expect(night('2026-12-24T19:01:00Z')).toBe('2026-12-25')
})

it('sao lưu rồi khôi phục: tin, file và tài khoản quay về đúng lúc đó', async () => {
  const send = async (room: string, text: string) =>
    h.call(token, 'POST', `/v1/conversations/${room}/messages`, { text })
  const room = (await h.call(token, 'POST', '/v1/conversations', { title: 'Kho' })).body.id
  await send(room, 'trước khi sao lưu')
  await h.services.storage.put('files/giu-lai', Buffer.from('nội dung'), 10, 'text/plain')
  const shop = await createShop(h, token)
  await shop.add(shop.orders.id, [{ 'Mã đơn': 'DH-1', 'Giá trị': '2tr' }])

  const worker = maintain()
  await worker.tick()
  const [backup] = await listBackups(h.services.config)
  expect(backup).toMatchObject({ reason: 'nightly' })
  await worker.tick()
  expect(await listBackups(h.services.config)).toHaveLength(1)

  await send(room, 'sau khi sao lưu')
  await shop.add(shop.orders.id, [{ 'Mã đơn': 'DH-2' }])
  await h.services.storage.delete('files/giu-lai')
  // Bản mới hơn có bảng mà bản sao lưu chưa biết.
  await h.services.db.execute('create table bang_moi (id int)')
  // Tên bản sao lưu tính theo giây.
  await new Promise((resolve) => setTimeout(resolve, 1_100))
  expect((await h.call(token, 'POST', `/v1/backups/${backup?.id}/restore`, {})).status).toBe(200)
  await new Promise((resolve) => setTimeout(resolve, 1_100))
  const blocked = await h.call(token, 'GET', '/v1/me')
  expect([blocked.status, blocked.body.error.code]).toEqual([503, 'maintenance'])

  await worker.tick()
  expect(pause).toHaveBeenCalledOnce()
  expect(restart).toHaveBeenCalledOnce()
  await new Promise((resolve) => setTimeout(resolve, 1_100))
  expect((await system()).task).toMatchObject({ kind: 'restore', state: 'done' })
  const { items } = (await h.call(token, 'GET', `/v1/conversations/${room}/messages`)).body
  expect(items.map((item: { text: string }) => item.text)).toEqual(['trước khi sao lưu'])
  expect(await h.services.storage.get('files/giu-lai')).toBeDefined()
  // Bảng người dùng tự tạo nằm ở schema riêng, cũng phải quay về và ghi tiếp được.
  expect(await shop.names()).toEqual(['DH-1'])
  await shop.add(shop.orders.id, [{ 'Mã đơn': 'DH-3' }])
  expect(await shop.names({ search: 'dh-3' })).toEqual(['DH-3'])
  const extra = await h.services.db.execute(`select to_regclass('bang_moi') as found`)
  expect(extra.rows[0]?.found).toBeNull()
  expect((await listBackups(h.services.config)).map(({ reason }) => reason)).toEqual([
    'before-restore',
    'nightly',
  ])
}, 60_000)

it('bản sao lưu hỏng thì dữ liệu hiện tại còn nguyên', async () => {
  const [backup] = await listBackups(h.services.config)
  const folder = join(h.services.config.DATA_DIR, 'backups', backup?.id ?? '')
  await writeFile(join(folder, 'database.dump'), 'hỏng')
  const before = await h.services.db.select().from(users)
  await writeTask(h.services.config, {
    kind: 'restore',
    backupId: backup?.id ?? null,
    state: 'waiting',
    error: null,
  })
  await maintain().tick()
  await new Promise((resolve) => setTimeout(resolve, 1_100))
  expect((await system()).task).toMatchObject({ state: 'failed', error: 'unexpected' })
  expect(await h.services.db.select().from(users)).toEqual(before)
  const names = await readdir(join(h.services.config.DATA_DIR, 'backups'))
  expect(names.filter((item) => item.endsWith('.tmp'))).toEqual([])
}, 60_000)

it('khôi phục bản cũ nhất thì bản đó không bị dọn mất, thiếu file thì chưa động vào dữ liệu', async () => {
  const { services } = h
  const root = join(services.config.DATA_DIR, 'backups')
  await services.storage.put('files/cu-nhat', Buffer.from('cũ'), 3, 'text/plain')
  const oldest = await createBackup(services, 'manual')
  const info = JSON.parse(await readFile(join(root, oldest.id, 'info.json'), 'utf8'))
  await services.storage.delete('files/cu-nhat')
  // Mười bốn bản mới hơn, chỉ cần có mặt để đếm.
  for (let day = 10; day < 24; day += 1) {
    const id = `2099-01-${day}T00-00-00Z`
    await mkdir(join(root, id))
    await writeFile(join(root, id, 'files.txt'), '')
    const createdAt = `2099-01-${day}T00:00:00.000Z`
    await writeFile(join(root, id, 'info.json'), JSON.stringify({ ...info, id, createdAt }))
  }
  await services.db.execute('create table sau_do (id int)')
  await new Promise((resolve) => setTimeout(resolve, 1_100))
  const restore = async () => {
    const task = { kind: 'restore', backupId: oldest.id, state: 'waiting', error: null } as const
    await writeTask(services.config, task)
    await maintain().tick()
    const found = await services.db.execute(`select to_regclass('sau_do') as found`)
    return [(await readTask(services.config))?.state, found.rows[0]?.found]
  }

  const copy = join(root, 'files', 'files', 'cu-nhat')
  await rename(copy, `${copy}-cat-di`)
  expect(await restore()).toEqual(['failed', 'sau_do'])
  await writeFile(copy, 'cũ')
  // Tên bản sao lưu tính theo giây.
  await new Promise((resolve) => setTimeout(resolve, 1_100))
  expect(await restore()).toEqual(['done', null])
  expect(await services.storage.get('files/cu-nhat')).toBeDefined()
}, 60_000)

it('Worker bị tắt giữa chừng thì báo là chưa xong, không tự làm lại', async () => {
  await writeTask(h.services.config, {
    kind: 'backup',
    backupId: null,
    state: 'running',
    error: null,
  })
  await maintain().tick()
  expect((await system()).task).toMatchObject({ state: 'failed', error: 'interrupted' })
})

it('cập nhật chỉ chạy khi máy chủ đã bật, và chỉ chủ sở hữu làm được', async () => {
  expect((await h.call(token, 'POST', '/v1/system/update', {})).status).toBe(409)
  const { DATA_DIR } = h.services.config
  await mkdir(join(DATA_DIR, 'host'), { recursive: true })
  await writeFile(join(DATA_DIR, 'host', 'updater'), '')
  expect((await h.call(token, 'POST', '/v1/system/update', {})).status).toBe(200)
  expect(await readdir(join(DATA_DIR, 'control'))).toContain('update.request')

  const admin = await h.createUser('admin', ROLE_PERMISSIONS.admin)
  for (const path of ['/v1/system', '/v1/backups']) {
    expect((await h.call(admin.token, 'GET', path)).status).toBe(403)
  }
})
