import { chmodSync, existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, it } from 'vitest'
import { HermesDriver } from './hermes'

/** Chương trình `hermes` giả, theo đúng định dạng đã đo được trên Hermes 1.1.1. */
const FAKE = `#!${process.execPath}
const { appendFileSync, existsSync } = require('node:fs')
const { join } = require('node:path')
const [, , ...args] = process.argv
const has = (name) => existsSync(join(__dirname, name))
if (args[0] === '--version') return console.log('Hermes Agent v1.1.1 (2026.12.20)')
if (args.includes('--probe')) return process.exit(has('cu') ? 2 : 0)
if (args.includes('attach')) {
  appendFileSync(join(__dirname, 'attach'), 'x')
  console.log('cảnh báo gì đó')
  return console.log(JSON.stringify({ endpoint: { api_origin: 'http://127.0.0.1:9119' } }))
}
let count = 0
require('node:readline').createInterface({ input: process.stdin }).on('line', (line) => {
  const { id, purpose, profile } = JSON.parse(line)
  if (profile === 'la') {
    return console.log(JSON.stringify({ id, ok: false, error: { code: 'unknown_profile' } }))
  }
  if (has('tat') && ++count > 1) process.exit(1)
  console.log(JSON.stringify({ id, ok: true, ticket: [purpose, profile, process.pid].join('/') }))
})
`

let folder: string
let driver: HermesDriver
const put = (name: string) => writeFileSync(join(folder, name), '')
const attached = () => readFileSync(join(folder, 'attach'), 'utf8').length

beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), 'hermes-'))
  const program = join(folder, 'hermes')
  writeFileSync(program, FAKE)
  chmodSync(program, 0o755)
  driver = new HermesDriver(() => program)
})
afterEach(() => driver.stop())

const http = (grant: string, path = '/api/skills') =>
  driver.route({
    kind: 'http',
    agent: 'hermes',
    method: 'GET',
    path,
    headers: { 'x-simple-grant': grant, accept: 'application/json' },
  })
const ticketOf = async (grant: string) =>
  String((await http(grant)).headers['x-hermes-gateway-ticket'])

it('nhận ra Hermes, bản quá cũ và máy chưa cài', async () => {
  expect(await driver.find()).toEqual({ kind: 'hermes', version: '1.1.1', problem: null })
  put('cu')
  expect((await driver.find())?.problem).toBe('outdated')
  expect(await new HermesDriver(() => undefined).find()).toBeUndefined()
})

it('gắn đúng loại vé, và không chuyển lời ghi nội bộ tới Hermes', async () => {
  const { origin, path, headers } = await http('native-http kho')
  expect(origin).toBe('http://127.0.0.1:9119')
  expect(path).toBe('/api/skills')
  expect(headers['x-hermes-gateway-ticket']).toMatch(/^native-http\/kho\//)
  expect(headers).not.toHaveProperty('x-simple-grant')
  expect(headers.accept).toBe('application/json')
})

it('kết nối chat dùng vé trong giao thức con, bỏ vé trong đường dẫn', async () => {
  const target = await driver.route({
    kind: 'ws',
    agent: 'hermes',
    path: '/api/ws?ticket=local',
    headers: {},
  })
  expect(target.path).toBe('/api/ws')
  expect(target.protocols?.[0]).toBe('hermes-gateway-v1')
  expect(target.protocols?.[1]).toMatch(/^hermes-gateway-ticket\.interactive\//)
})

it('nhiều lời gọi cùng lúc chỉ bật Hermes một lần', async () => {
  await Promise.all(Array.from({ length: 20 }, () => http('native-http')))
  expect(attached()).toBe(1)
})

it('phiên xin vé hỏng thì tự mở phiên mới', async () => {
  put('tat')
  const first = await ticketOf('native-http')
  const second = await ticketOf('native-http')
  expect(second.split('/')[2]).not.toBe(first.split('/')[2])
  expect(attached()).toBe(2)
})

it('Hermes từ chối vì sai profile thì báo lỗi, không mở lại', async () => {
  await expect(http('native-http la')).rejects.toThrow('unknown_profile')
  expect(existsSync(join(folder, 'attach')) && attached()).toBe(1)
})
