import { createApp } from './http/app'
import { onShutdown, startRuntime } from './platform/bootstrap'

const { services, database, log } = await startRuntime('api')
const app = await createApp(services, log)

onShutdown(log, async () => {
  await app.close()
  await database.close()
})

await app.listen({ host: services.config.HOST, port: services.config.PORT })
