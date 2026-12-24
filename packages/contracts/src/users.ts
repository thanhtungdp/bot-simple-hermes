import { z } from 'zod'
import { Id } from './common'
import { Permission, Role } from './permissions'

export const ThemeId = z.string().regex(/^[a-z0-9-]{1,40}$/)

export const Me = z.object({
  id: Id,
  name: z.string(),
  email: z.string(),
  role: Role,
  locale: z.enum(['vi', 'en']),
  theme: ThemeId,
  permissions: z.array(Permission),
})
export type Me = z.infer<typeof Me>
