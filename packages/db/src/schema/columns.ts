import { timestamp, uuid } from 'drizzle-orm/pg-core'
import { uuidv7 } from '../uuid'

export const id = () => uuid('id').primaryKey().$defaultFn(uuidv7)
export const at = (name: string) => timestamp(name, { withTimezone: true, mode: 'date' })
export const createdAt = () => at('created_at').notNull().defaultNow()
