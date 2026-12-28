/**
 * Gửi bản mới qua mạng tới các máy đã cài app: `pnpm ota "Sửa lỗi bàn phím"`.
 * Phần native đã đổi so với bản cài gần nhất thì máy cũ không nhận được, nên dừng lại và báo.
 * Đóng xong một bản cài mới thì chạy `pnpm ota --installed android` (hoặc `ios`) để ghi nhớ.
 */
import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'

const RECORD = new URL('../installed.json', import.meta.url)
const CHANNEL = 'preview'
const [message, target] = process.argv.slice(2)

const run = (args, options) => execFileSync('npx', args, { encoding: 'utf8', ...options })
const fingerprint = (platform) => {
  const print = run(['expo-updates', 'fingerprint:generate', '--platform', platform], {
    stdio: ['ignore', 'pipe', 'ignore'],
    maxBuffer: 64 * 1024 * 1024,
  })
  return JSON.parse(print.slice(print.indexOf('{'))).hash
}
const installed = JSON.parse(readFileSync(RECORD, 'utf8'))

if (message === '--installed') {
  const platform = target ?? 'android'
  installed[platform] = fingerprint(platform)
  writeFileSync(RECORD, `${JSON.stringify(installed, null, 2)}\n`)
  console.log(`Đã ghi nhớ bản cài ${platform} ${installed[platform]}`)
  process.exit()
}
if (!message) {
  console.error('Thiếu lời mô tả. Ví dụ: pnpm ota "Sửa lỗi bàn phím"')
  process.exit(1)
}
const platforms = Object.keys(installed)
const changed = platforms.filter((platform) => installed[platform] !== fingerprint(platform))
if (changed.length) {
  console.error(`Phần native đã đổi (${changed.join(', ')}), phải đóng và gửi bản cài mới.`)
  process.exit(1)
}
// Các trang nhúng sinh ra từ mã web, phải mới bằng phần còn lại.
execFileSync('pnpm', ['run', 'build'], { stdio: 'inherit' })
for (const platform of platforms) {
  run(
    [
      'eas-cli@latest',
      'update',
      '--channel',
      CHANNEL,
      '--platform',
      platform,
      '--message',
      message,
      '--environment',
      CHANNEL,
      '--non-interactive',
    ],
    { stdio: 'inherit' },
  )
}
