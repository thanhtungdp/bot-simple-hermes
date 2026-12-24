import { z } from 'zod'
import { REACTIONS } from './limits'

export const Emoji = z.enum(REACTIONS)
export type Emoji = z.infer<typeof Emoji>
