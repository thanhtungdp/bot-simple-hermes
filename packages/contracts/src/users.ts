import { z } from 'zod'
import { Id } from './common'
import { Permission, Role } from './permissions'

export const Me = z.object({
  id: Id,
  name: z.string(),
  email: z.string(),
  role: Role,
  locale: z.enum(['vi', 'en']),
  permissions: z.array(Permission),
})
export type Me = z.infer<typeof Me>
