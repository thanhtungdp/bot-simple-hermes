import { mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, join } from 'node:path'
import { searchPath } from '../drivers/run'
import { HOME, LOG, PROGRAM, SERVICE_ENV } from '../home'
import { ok, type Service } from './service'

const LABEL = 'com.simple.connector'
const FILE = join(homedir(), 'Library/LaunchAgents', `${LABEL}.plist`)
const domain = () => `gui/${process.getuid?.() ?? 501}`

const xml = (text: string) =>
  text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
const string = (text: string) => `<string>${xml(text)}</string>`

export const plist = () => `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key>${string(LABEL)}
  <key>ProgramArguments</key>
  <array>${[process.execPath, PROGRAM, 'run'].map(string).join('')}</array>
  <key>EnvironmentVariables</key>
  <dict>
    <key>PATH</key>${string(searchPath().join(':'))}
    <key>SIMPLE_CONNECTOR_HOME</key>${string(HOME)}
    <key>${SERVICE_ENV}</key>${string('1')}
  </dict>
  <key>RunAtLoad</key><true/>
  <key>KeepAlive</key><dict><key>SuccessfulExit</key><false/></dict>
  <key>ThrottleInterval</key><integer>5</integer>
  <key>ProcessType</key>${string('Interactive')}
  <key>StandardOutPath</key>${string(LOG)}
  <key>StandardErrorPath</key>${string(LOG)}
</dict>
</plist>
`

/** Chạy khi người dùng đăng nhập vào máy, cùng tài khoản với Hermes nên thấy đúng dữ liệu của nó. */
export const launchd: Service = {
  async install() {
    mkdirSync(dirname(FILE), { recursive: true })
    await ok('launchctl', ['bootout', `${domain()}/${LABEL}`])
    writeFileSync(FILE, plist())
    // Vừa gỡ bản cũ thì macOS cần một lúc mới nhận bản mới.
    for (let attempt = 0; attempt < 5; attempt++) {
      if (await ok('launchctl', ['bootstrap', domain(), FILE])) return true
      await new Promise((resolve) => setTimeout(resolve, 1000))
    }
    return ok('launchctl', ['load', '-w', FILE])
  },
  async remove() {
    await ok('launchctl', ['bootout', `${domain()}/${LABEL}`])
    rmSync(FILE, { force: true })
  },
}
