/**
 * Gửi bản mới qua mạng tới các máy đã cài app: `pnpm ota "Sửa lỗi bàn phím"`.
 * Phần native đã đổi so với bản cài gần nhất thì máy cũ không nhận được, nên dừng lại và báo.
 * Đóng xong một bản cài mới thì chạy `pnpm ota --installed` để ghi nhớ.
 */
import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'

const RECORD = new URL('../installed.json', import.meta.url)
const CHANNEL = 'preview'
const [message] = process.argv.slice(2)

const run = (args, options) => execFileSync('npx', args, { encoding: 'utf8', ...options })
const print = run(['expo-updates', 'fingerprint:generate', '--platform', 'android'], {
  stdio: ['ignore', 'pipe', 'ignore'],
  maxBuffer: 64 * 1024 * 1024,
})
const { hash } = JSON.parse(print.slice(print.indexOf('{')))

if (message === '--installed') {
  writeFileSync(RECORD, `${JSON.stringify({ android: hash }, null, 2)}\n`)
  console.log(`Đã ghi nhớ bản cài ${hash}`)
  process.exit()
}
if (!message) {
  console.error('Thiếu lời mô tả. Ví dụ: pnpm ota "Sửa lỗi bàn phím"')
  process.exit(1)
}
if (JSON.parse(readFileSync(RECORD, 'utf8')).android !== hash) {
  console.error('Phần native đã đổi, phải đóng và gửi bản cài mới, không gửi qua mạng được.')
  process.exit(1)
}
run(
  [
    'eas-cli@latest',
    'update',
    '--channel',
    CHANNEL,
    '--platform',
    'android',
    '--message',
    message,
    '--environment',
    CHANNEL,
    '--non-interactive',
  ],
  { stdio: 'inherit' },
)
