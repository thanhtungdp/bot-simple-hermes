import { expect, it } from 'vitest'
import { localUrl } from './answer'
import { plist } from './service/launchd'
import { unit } from './service/systemd'

const target = (origin: string, path: string) => ({ origin, path, headers: {} })

it('chỉ đi tới agent trên chính máy này', () => {
  expect(localUrl(target('http://127.0.0.1:9119', '/api/skills?a=1')).href).toBe(
    'http://127.0.0.1:9119/api/skills?a=1',
  )
  for (const path of ['http://192.168.1.1/', '//evil.test/x', 'http://127.0.0.1:22/']) {
    expect(() => localUrl(target('http://127.0.0.1:9119', path))).toThrow()
  }
  expect(() => localUrl(target('http://192.168.1.1', '/'))).toThrow()
})

it('dịch vụ nền tự bật lại khi lỗi, và dừng hẳn khi quản trị ngắt máy', () => {
  expect(plist()).toContain('<key>KeepAlive</key><dict><key>SuccessfulExit</key><false/></dict>')
  expect(plist()).toContain('<string>run</string>')
  expect(unit()).toContain('Restart=on-failure')
  expect(unit()).toMatch(/ExecStart=".+" ".+connector\.cjs" run/)
})
