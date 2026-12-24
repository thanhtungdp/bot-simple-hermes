import type { AddressInfo } from 'node:net'
import type { LiveMessage } from '@simple/contracts'
import { pushSubscriptions, users } from '@simple/db'
import { sql } from 'drizzle-orm'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import WebSocket from 'ws'
import { createHarness, type Harness } from '../../../test/harness'
import { createBrowser } from '../../../test/push-receiver'
import { createSetupLink } from './one-time-links'

const ORIGIN = 'https://simple.test'
const EMAIL = 'chu@congty.vn'
const PASSWORD = 'mat-khau-du-dai'

let h: Harness
let cookie: string
beforeAll(async () => {
  h = await createHarness()
  await h.services.db.execute(sql`truncate ${users} cascade`)
})
afterAll(() => h.close())

const post = (url: string, payload: object, headers: Record<string, string> = {}) =>
  h.app.inject({ method: 'POST', url, payload, headers: { origin: ORIGIN, ...headers } })

const signIn = (password = PASSWORD, headers = {}) =>
  post('/auth/sign-in/email', { email: EMAIL, password }, headers)

const cookieOf = (response: Awaited<ReturnType<typeof post>>) =>
  response.cookies.map((c) => `${c.name}=${encodeURIComponent(c.value)}`).join('; ')

describe('tạo chủ sở hữu và đăng nhập', () => {
  it('link thiết lập chỉ dùng được một lần', async () => {
    const link = new URL(await createSetupLink(h.services.db, ORIGIN))
    const body = {
      token: link.hash.slice(1),
      name: 'Anh Tùng',
      email: EMAIL.toUpperCase(),
      password: PASSWORD,
      locale: 'vi',
    }
    expect((await post('/auth/setup', { ...body, token: 'sai' })).statusCode).toBe(403)
    expect((await post('/auth/setup', { ...body, password: 'ngan' })).statusCode).toBe(400)
    expect((await post('/auth/setup', body)).statusCode).toBe(200)
    expect((await post('/auth/setup', body)).statusCode).toBe(403)
    const second = new URL(await createSetupLink(h.services.db, ORIGIN))
    expect((await post('/auth/setup', { ...body, token: second.hash.slice(1) })).statusCode).toBe(
      409,
    )
  })

  it('đăng nhập, dùng phiên, đăng xuất', async () => {
    expect((await signIn('sai-mat-khau')).statusCode).toBe(401)
    const response = await signIn()
    expect(response.statusCode).toBe(200)
    const set = response.cookies[0]
    expect(set).toMatchObject({ httpOnly: true, secure: true, sameSite: 'Lax' })
    cookie = cookieOf(response)

    const me = await h.app.inject({ url: '/v1/me', headers: { cookie } })
    expect(me.json()).toMatchObject({ email: EMAIL, role: 'owner', locale: 'vi' })

    const other = cookieOf(await signIn())
    await post('/auth/sign-out', {}, { cookie: other })
    expect((await h.app.inject({ url: '/v1/me', headers: { cookie: other } })).statusCode).toBe(401)
  })

  it('bật thông báo theo phiên, đăng xuất thì máy đó ngừng nhận', async () => {
    const other = cookieOf(await signIn())
    const { subscription } = createBrowser()
    const subscribe = (headers: object) =>
      post('/v1/push/subscribe', subscription, headers as Record<string, string>)
    const owners = async () =>
      (await h.services.db.select().from(pushSubscriptions)).map((row) => row.sessionId)
    expect((await subscribe({ cookie })).statusCode).toBe(200)
    const [first] = await owners()
    // Cùng một trình duyệt đăng nhập lại: địa chỉ chuyển sang phiên mới, không báo hai lần.
    expect((await subscribe({ cookie: other })).statusCode).toBe(200)
    expect(await owners()).not.toContain(first)
    expect(await owners()).toHaveLength(1)
    await post('/auth/sign-out', {}, { cookie: other })
    expect(await owners()).toEqual([])
  })

  it('chặn yêu cầu dùng cookie từ trang khác', async () => {
    const payload = { title: 'Giả mạo' }
    const evil = { cookie, origin: 'https://ke-xau.test' }
    expect((await post('/v1/conversations', payload, evil)).statusCode).toBe(403)
    expect((await post('/v1/conversations', payload, { cookie })).statusCode).toBe(200)
  })

  it('không mở đăng ký tự do', async () => {
    const response = await post('/auth/sign-up/email', {
      name: 'Người lạ',
      email: 'la@la.vn',
      password: PASSWORD,
    })
    expect(response.statusCode).toBe(404)
  })
})

describe('mời người, khóa và đặt lại mật khẩu', () => {
  const asOwner = async (method: 'GET' | 'POST' | 'DELETE', url: string, payload?: object) => {
    const headers = { cookie, origin: ORIGIN }
    const response = await h.app.inject({ method, url, headers, payload })
    return { status: response.statusCode, body: response.json() }
  }
  const tokenOf = (url: string) => new URL(url).hash.slice(1)
  const join = (token: string, email: string) =>
    post('/auth/join', { token, name: 'Chị Mai', email, password: PASSWORD, locale: 'vi' })
  const signInAs = (email: string, password = PASSWORD) =>
    post('/auth/sign-in/email', { email, password })

  it('link mời dùng một lần, thu hồi thì hết dùng được', async () => {
    const invite = await asOwner('POST', '/v1/invites', { label: 'Mai', role: 'member' })
    const token = tokenOf(invite.body.url)
    expect((await join(token, EMAIL)).statusCode).toBe(409)
    expect((await join(token, 'mai@congty.vn')).statusCode).toBe(200)
    expect((await join(token, 'khac@congty.vn')).statusCode).toBe(403)

    const second = await asOwner('POST', '/v1/invites', { label: 'Nhầm', role: 'member' })
    const { invites } = (await asOwner('GET', '/v1/accounts')).body
    expect(invites).toMatchObject([{ label: 'Nhầm', invitedBy: 'Anh Tùng' }])
    await asOwner('DELETE', `/v1/invites/${invites[0].id}`)
    expect((await join(tokenOf(second.body.url), 'nham@congty.vn')).statusCode).toBe(403)
  })

  it('khóa thì mất quyền ngay, đặt lại mật khẩu thì mật khẩu cũ hết dùng', async () => {
    const { items } = (await asOwner('GET', '/v1/accounts')).body
    const mai = items.find((item: { email: string }) => item.email === 'mai@congty.vn')
    const session = { cookie: cookieOf(await signInAs(mai.email)) }
    const me = () => h.app.inject({ url: '/v1/me', headers: session })
    expect((await me()).statusCode).toBe(200)

    await asOwner('POST', `/v1/accounts/${mai.id}/disabled`, { disabled: true })
    expect((await me()).statusCode).toBe(401)
    expect((await signInAs(mai.email)).statusCode).toBe(403)

    await asOwner('POST', `/v1/accounts/${mai.id}/disabled`, { disabled: false })
    const { url } = (await asOwner('POST', `/v1/accounts/${mai.id}/password-link`)).body
    const body = { token: tokenOf(url), password: 'mat-khau-moi-tinh' }
    expect((await post('/auth/reset', body)).statusCode).toBe(200)
    expect((await post('/auth/reset', body)).statusCode).toBe(403)
    expect((await signInAs(mai.email)).statusCode).toBe(401)
    expect((await signInAs(mai.email, body.password)).statusCode).toBe(200)
  })
})

describe('thời gian thực', () => {
  const open = async (headers: Record<string, string>) => {
    if (!h.app.server.listening) await h.app.listen({ host: '127.0.0.1', port: 0 })
    const { port } = h.app.server.address() as AddressInfo
    const socket = new WebSocket(`ws://127.0.0.1:${port}/ws`, { headers })
    const received: LiveMessage[] = []
    socket.on('message', (data) => received.push(JSON.parse(String(data))))
    await new Promise((resolve, reject) => socket.once('open', resolve).once('error', reject))
    return { socket, received }
  }

  it('tin mới tới đúng người trong cuộc trò chuyện', async () => {
    const mine = await open({ cookie, origin: ORIGIN })
    const stranger = await h.createUser()
    const theirs = await open({ authorization: `Bearer ${stranger.token}` })
    const { id } = (await post('/v1/conversations', { title: 'Riêng' }, { cookie })).json()
    await post(`/v1/conversations/${id}/messages`, { text: 'Chào' }, { cookie })
    await new Promise((resolve) => setTimeout(resolve, 300))
    const messages = (list: LiveMessage[]) => list.filter((m) => m.type === 'message')
    expect(messages(mine.received)).toMatchObject([{ message: { text: 'Chào' } }])
    expect(messages(theirs.received)).toEqual([])
    mine.socket.close()
    theirs.socket.close()
  })

  it('từ chối khi chưa đăng nhập hoặc mở từ trang khác', async () => {
    await expect(open({ origin: ORIGIN })).rejects.toThrow('401')
    await expect(open({ cookie, origin: 'https://ke-xau.test' })).rejects.toThrow('403')
  })
})

describe('dò mật khẩu', () => {
  it('thử sai nhiều lần thì bị chặn', async () => {
    const codes = []
    for (let i = 0; i < 12; i++) {
      codes.push((await signIn('sai', { 'x-simple-client-ip': `9.9.9.${i}` })).statusCode)
    }
    expect(codes.at(-1)).toBe(429)
  })
})
