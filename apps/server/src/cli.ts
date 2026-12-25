import { writeFile } from 'node:fs/promises'
import { createDatabase, users } from '@simple/db'
import { eq } from 'drizzle-orm'
import { buildOpenApi } from './http/openapi'
import { createRegistry } from './kernel/registry'
import { operations } from './modules'
import { createResetLink, createSetupLink } from './modules/auth'
import { createBackup, restoreAndWait } from './modules/system'
import { findUserByEmail } from './modules/users'
import { migrate, startRuntime } from './platform/bootstrap'
import { loadConfig } from './platform/config'
import { VERSION } from './version'

const commands: Record<string, (args: string[]) => Promise<void>> = {
  migrate: async () => {
    await migrate(loadConfig())
    console.log('Cơ sở dữ liệu đã ở phiên bản mới nhất')
  },

  /** In link tạo chủ sở hữu, dùng một lần trong 24 giờ. */
  'setup-link': async () => {
    const config = loadConfig()
    const database = createDatabase(config.DATABASE_URL, { max: 1 })
    try {
      const [owner] = await database.db
        .select({ id: users.id })
        .from(users)
        .where(eq(users.role, 'owner'))
        .limit(1)
      if (owner) throw new Error('Bản cài này đã có chủ sở hữu')
      console.log(await createSetupLink(database.db, config.PUBLIC_URL))
    } finally {
      await database.close()
    }
  },

  /** Đường lui khi quản trị quên mật khẩu mà máy chủ chưa gửi được email. */
  'reset-link': async ([email = '']) => {
    const config = loadConfig()
    const database = createDatabase(config.DATABASE_URL, { max: 1 })
    try {
      const user = await findUserByEmail(database.db, email.toLowerCase())
      if (!user) throw new Error('Không có tài khoản nào dùng email này')
      console.log(
        await database.db.transaction((tx) => createResetLink(tx, config.PUBLIC_URL, user.id)),
      )
    } finally {
      await database.close()
    }
  },

  /** Kịch bản cập nhật trên máy chủ gọi trước khi thay bản mới. */
  backup: async () => {
    const { services, database } = await startRuntime('cli')
    try {
      const { id } = await createBackup(services, 'before-update')
      console.log(`Đã sao lưu: ${id}`)
    } finally {
      await database.close()
    }
  },

  /** `docker/restore.sh` gọi khi chuyển sang máy khác. */
  restore: async ([id = '']) => {
    await restoreAndWait(loadConfig(), id)
    console.log(`Đã khôi phục: ${id}`)
  },

  openapi: async ([file = 'openapi.json']) => {
    const document = buildOpenApi(createRegistry(operations), VERSION)
    await writeFile(file, `${JSON.stringify(document, null, 2)}\n`)
  },
}

const [name = '', ...args] = process.argv.slice(2)
const command = commands[name]
if (!command) {
  console.error(`Các lệnh: ${Object.keys(commands).join(', ')}`)
  process.exit(1)
}
try {
  await command(args)
} catch (error) {
  console.error((error as Error).message)
  process.exitCode = 1
}
