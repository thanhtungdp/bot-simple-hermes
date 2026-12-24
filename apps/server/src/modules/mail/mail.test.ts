import { settings } from '@simple/db'
import { afterAll, beforeAll, expect, it } from 'vitest'
import { startFakeSmtp } from '../../../test/fake-smtp'
import { createHarness, type Harness } from '../../../test/harness'

let h: Harness
let smtp: Awaited<ReturnType<typeof startFakeSmtp>>
beforeAll(async () => {
  smtp = await startFakeSmtp()
  h = await createHarness()
})
afterAll(async () => {
  // Các bộ kiểm thử khác dùng chung cơ sở dữ liệu.
  await h.services.db.delete(settings)
  await h.close()
  await smtp.close()
})

const config = (port: number) => ({
  host: '127.0.0.1',
  port,
  username: '',
  from: 'simple@congty.vn',
})
const linkIn = (mail = '') =>
  mail.replace(/=\r\n/g, '').match(/https:\/\/simple\.test\/\w+#[\w-]+/)?.[0]
const waitForMail = (count: number) => expect.poll(() => smtp.mails.length).toBe(count)

it('không gửi được thì không lưu, gửi thử được thì lưu và không trả mật khẩu', async () => {
  const { token } = await h.createUser()
  const wrong = await h.call(token, 'POST', '/v1/mail', config(1))
  expect(wrong.status).toBe(400)
  expect((await h.call(token, 'GET', '/v1/mail')).body.settings).toBeNull()

  expect((await h.call(token, 'POST', '/v1/mail', config(smtp.port))).status).toBe(200)
  expect(smtp.mails).toHaveLength(1)
  expect((await h.call(token, 'GET', '/v1/mail')).body.settings).toEqual(config(smtp.port))
  expect((await h.call(undefined, 'GET', '/v1/organization')).body.mail).toBe(true)
})

it('gửi lời mời và link đặt lại mật khẩu qua email', async () => {
  const { token, user } = await h.createUser()
  const invite = { label: 'Lan', email: 'lan@congty.vn', role: 'member' }
  const { body } = await h.call(token, 'POST', '/v1/invites', invite)
  expect(body.sent).toBe(true)
  await waitForMail(2)
  expect(linkIn(smtp.mails[1])).toBe(body.url)

  const forgot = (email: string) => h.call(undefined, 'POST', '/auth/forgot', { email })
  expect((await forgot(user.email)).status).toBe(200)
  await waitForMail(3)
  const reset = linkIn(smtp.mails[2])?.split('#')[1]
  const done = await h.call(undefined, 'POST', '/auth/reset', {
    token: reset,
    password: 'mat-khau-moi-123',
  })
  expect(done.status).toBe(200)

  const stranger = await forgot('khong-co@congty.vn')
  expect(stranger.body).toEqual({ ok: true })
  expect(smtp.mails).toHaveLength(3)
  expect(h.lines.join('\n')).not.toContain(user.email)
})

it('đổi máy chủ thư thì phải nhập lại mật khẩu đang lưu', async () => {
  const { token } = await h.createUser()
  const sealed = h.services.secrets.seal('bí mật')
  const value = { ...config(smtp.port), host: 'mail.congty.vn', password: sealed }
  await h.services.db.update(settings).set({ value })
  const moved = await h.call(token, 'POST', '/v1/mail', config(smtp.port))
  expect(moved.status).toBe(400)
  expect(moved.body.error.message).toContain('nhập lại mật khẩu')
  expect((await h.call(token, 'DELETE', '/v1/mail')).status).toBe(200)
  expect((await h.call(token, 'GET', '/v1/mail')).body.settings).toBeNull()
})
