import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { afterEach, beforeEach, expect, it } from 'vitest'
import { installScript } from './install'

let folder: string
let env: Record<string, string>
const HOME = () => join(folder, 'home')
const LAUNCHER = () => join(HOME(), 'simple-connector')

beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), 'simple-install-'))
  // Chỉ máy chủ Simple trả lời. Ai tải Node.js thì lệnh cài báo lỗi.
  const curl = `#!/bin/sh
case "$2" in
  */connect/connector.cjs) echo 'console.log(JSON.stringify(process.argv.slice(2)))' > "$4" ;;
  *) exit 1 ;;
esac
`
  writeFileSync(join(folder, 'curl'), curl, { mode: 0o700 })
  env = {
    PATH: [folder, dirname(process.execPath), '/usr/bin', '/bin'].join(':'),
    HOME: folder,
    SIMPLE_CONNECTOR_HOME: HOME(),
  }
})
afterEach(() => rmSync(folder, { recursive: true, force: true }))

const install = () =>
  execFileSync('sh', ['-s', 'ma-ket-noi'], {
    env,
    input: installScript('https://simple.test'),
    encoding: 'utf8',
  })

it('dùng Node.js có sẵn trên máy, không tải thêm', () => {
  const output = install()
  expect(output).toContain(`Using Node.js ${process.version}`)
  expect(output).not.toContain('Downloading')
  expect(output).toContain('["connect","https://simple.test","ma-ket-noi"]')
})

it('Node.js đã dùng bị gỡ thì dịch vụ tự tìm bản khác', () => {
  install()
  const text = readFileSync(LAUNCHER(), 'utf8')
  const gone = text.replace(/^for NODE in '[^']+'/m, `for NODE in '${folder}/da-go/node'`)
  expect(gone).not.toBe(text)
  writeFileSync(LAUNCHER(), gone)
  expect(execFileSync(LAUNCHER(), ['run'], { env, encoding: 'utf8' })).toContain('["run"]')
})
