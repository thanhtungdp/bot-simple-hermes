import { writeFile } from 'node:fs/promises'
import { parseArgs } from 'node:util'
import { PERMISSIONS } from '@simple/contracts'
import { createDatabase, users } from '@simple/db'
import { eq } from 'drizzle-orm'
import { buildOpenApi } from './http/openapi'
import { createRegistry } from './kernel/registry'
import { operations } from './modules'
import { issueApiKey } from './modules/api-keys'
import { createOwner } from './modules/users'
import { migrate } from './platform/bootstrap'
import { loadConfig } from './platform/config'
import { VERSION } from './version'

const commands: Record<string, (args: string[]) => Promise<void>> = {
  migrate: async () => {
    await migrate(loadConfig())
    console.log('Cơ sở dữ liệu đã ở phiên bản mới nhất')
  },

  /** Tạo chủ sở hữu nếu chưa có, rồi in ra một khóa API đủ quyền. */
  owner: async (args) => {
    const { values } = parseArgs({
      args,
      options: { name: { type: 'string' }, email: { type: 'string' } },
    })
    if (!values.name || !values.email) throw new Error('Cần --name và --email')
    const { name, email } = values
    const database = createDatabase(loadConfig().DATABASE_URL, { max: 1 })
    try {
      const token = await database.db.transaction(async (tx) => {
        const [existing] = await tx.select().from(users).where(eq(users.role, 'owner')).limit(1)
        const owner = existing ?? (await createOwner(tx, { name, email }))
        const issued = await issueApiKey(tx, {
          userId: owner.id,
          name: 'Dòng lệnh',
          permissions: [...PERMISSIONS],
        })
        return issued.token
      })
      console.log(token)
    } finally {
      await database.close()
    }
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
await command(args)
