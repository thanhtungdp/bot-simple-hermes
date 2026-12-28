import { mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { homedir, userInfo } from 'node:os'
import { dirname, join } from 'node:path'
import { searchPath } from '../drivers/run'
import { HOME, PROGRAM, SERVICE_ENV } from '../home'
import { ok, type Service } from './service'

const NAME = 'simple-connector.service'
const isRoot = () => process.getuid?.() === 0
const fileOf = () =>
  isRoot() ? `/etc/systemd/system/${NAME}` : join(homedir(), '.config/systemd/user', NAME)
const systemctl = (...args: string[]) => ok('systemctl', isRoot() ? args : ['--user', ...args])

const quote = (text: string) =>
  `"${text.replaceAll('\\', '\\\\').replaceAll('"', '\\"').replaceAll('%', '%%')}"`

export const unit = () => `[Unit]
Description=Simple Connector
After=network-online.target
Wants=network-online.target

[Service]
ExecStart=${[process.execPath, PROGRAM].map(quote).join(' ')} run
Environment=${quote(`PATH=${searchPath().join(':')}`)}
Environment=${quote(`HOME=${homedir()}`)}
Environment=${quote(`SIMPLE_CONNECTOR_HOME=${HOME}`)}
Environment=${SERVICE_ENV}=1
Restart=on-failure
RestartSec=5

[Install]
WantedBy=${isRoot() ? 'multi-user.target' : 'default.target'}
`

export const systemd: Service = {
  async install() {
    if (!(await systemctl('daemon-reload'))) return false
    const file = fileOf()
    mkdirSync(dirname(file), { recursive: true })
    writeFileSync(file, unit())
    // Không có dòng này thì dịch vụ của người dùng tắt ngay khi họ thoát phiên SSH.
    if (!isRoot()) await ok('loginctl', ['enable-linger', userInfo().username])
    return (
      (await systemctl('daemon-reload')) &&
      (await systemctl('enable', NAME)) &&
      (await systemctl('restart', NAME))
    )
  },
  async remove() {
    await systemctl('disable', '--now', NAME)
    rmSync(fileOf(), { force: true })
    await systemctl('daemon-reload')
  },
}
