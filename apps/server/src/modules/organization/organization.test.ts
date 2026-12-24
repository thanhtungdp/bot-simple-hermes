import { ROLE_PERMISSIONS } from '@simple/contracts'
import sharp from 'sharp'
import { afterAll, beforeAll, expect, it } from 'vitest'
import { createHarness, type Harness } from '../../../test/harness'

let h: Harness
beforeAll(async () => {
  h = await createHarness()
})
afterAll(() => h.close())

const picture = async (width: number, height: number) =>
  (
    await sharp({ create: { width, height, channels: 4, background: '#0059DB' } })
      .png()
      .toBuffer()
  ).toString('base64')

const fetchImage = (url: string, token?: string) =>
  h.app.inject({ url, headers: token ? { authorization: `Bearer ${token}` } : {} })

it('đổi tên và logo, trang đăng nhập và biểu tượng app đổi theo', async () => {
  const { token } = await h.createUser()
  const { status, body } = await h.call(token, 'PATCH', '/v1/organization', {
    name: ' Minh Phát ',
    logo: await picture(800, 200),
  })
  expect(status).toBe(200)
  expect(body).toMatchObject({ name: 'Minh Phát', mail: false })

  const open = await h.call(undefined, 'GET', '/v1/organization')
  expect(open.body).toEqual(body)
  const icon = await fetchImage(`/v1/organization/logo/${body.logo}?icon=true`)
  expect((await sharp(icon.rawPayload).metadata()).width).toBe(512)
  const manifest = await h.call(undefined, 'GET', '/manifest.webmanifest')
  expect(manifest.body.name).toBe('Minh Phát')
  expect(manifest.body.icons[0].src).toContain(body.logo)

  const cleared = await h.call(token, 'PATCH', '/v1/organization', { logo: null })
  expect(cleared.body).toMatchObject({ name: 'Minh Phát', logo: null })
  expect((await fetchImage(`/v1/organization/logo/${body.logo}`)).statusCode).toBe(404)
})

it('quản trị viên thường không đổi được, ảnh hỏng thì báo rõ', async () => {
  const admin = await h.createUser('admin', ROLE_PERMISSIONS.admin)
  expect((await h.call(admin.token, 'PATCH', '/v1/organization', { name: 'x' })).status).toBe(403)
  const owner = await h.createUser()
  const broken = await h.call(owner.token, 'PATCH', '/v1/organization', {
    logo: Buffer.from('không phải ảnh').toString('base64'),
  })
  expect(broken.status).toBe(400)
  expect(broken.body.error.message).toContain('Không đọc được ảnh')
})

it('hồ sơ: đổi tên, chức danh, ảnh; người khác thấy, người chưa đăng nhập thì không', async () => {
  const { token, user } = await h.createUser('member')
  const change = { name: 'Thu Hà', title: 'Quản lý xưởng', phone: '0901 234 567' }
  const saved = await h.call(token, 'PATCH', '/v1/me', { ...change, avatar: await picture(90, 60) })
  expect(saved.status).toBe(200)
  const me = (await h.call(token, 'GET', '/v1/me')).body
  expect(me).toMatchObject(change)

  const other = await h.createUser('member')
  const people = (await h.call(other.token, 'GET', '/v1/users')).body.items
  const row = people.find((item: { id: string }) => item.id === user.id)
  expect(row).toEqual({ id: user.id, name: 'Thu Hà', title: 'Quản lý xưởng', avatar: me.avatar })
  expect((await fetchImage(`/v1/avatars/${me.avatar}`, other.token)).statusCode).toBe(200)
  expect((await fetchImage(`/v1/avatars/${me.avatar}`)).statusCode).toBe(401)
  expect((await h.call(token, 'PATCH', '/v1/me', { phone: 'abc' })).status).toBe(400)
})
