import { BotDraft, Id } from '@simple/contracts'
import { z } from 'zod'
import { AppError } from '../../../kernel/errors'
import { defineOperation } from '../../../kernel/operation'
import { adapterFor, endpointOf, explain, profilesOf } from '../adapters'
import { findAgents, getServer } from '../agents.repo'

const MAX_DRAFTS = 10
const LANGUAGES = { vi: 'Vietnamese', en: 'English' } as const

const INSTRUCTIONS = `You set up AI teammates for a company chat app. Read the request and plan the bots it asks for.
Reply with JSON only, no code fence: {"bots":[{"name":"","role":"","instructions":""}]}
- name: short and friendly, at most 40 characters, unique, not one of the existing names.
- role: one short phrase saying what the bot takes care of, at most 80 characters.
- instructions: the bot's standing instructions, addressed to the bot, 60 to 150 words: who it is, what it does, how it answers, what it must ask a person before doing. Do not invent facts about the company.
Make exactly the bots requested. If no number or list is given, make the few that fit, at most 5. Never more than ${MAX_DRAFTS}.`

/** Mô hình hay kèm lời dẫn hoặc dấu khung mã, nên chỉ lấy phần từ ngoặc mở đầu tới ngoặc đóng cuối. */
const Reply = z
  .string()
  .transform((text, context) => {
    try {
      return JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1)) as unknown
    } catch {
      context.addIssue('Không phải JSON')
      return z.NEVER
    }
  })
  .pipe(
    z.object({
      bots: z.array(
        z.object({
          name: z.string().trim().min(1),
          role: z.string().trim().default(''),
          instructions: z.string().trim().default(''),
        }),
      ),
    }),
  )

export const draftAgents = defineOperation({
  name: 'agents.draft',
  summary: 'Phác danh sách bot từ một câu yêu cầu bằng mô hình của máy chủ bot. Chưa tạo gì',
  kind: 'mutation',
  input: z.object({
    id: Id,
    request: z.string().trim().min(1).max(2000),
    language: z.enum(['vi', 'en']).default('vi'),
  }),
  output: z.object({ items: z.array(BotDraft) }),
  permission: 'agents.manage',
  http: { method: 'POST', path: '/v1/agent-servers/:id/drafts' },
  handler: async ({ tx, services }, { id, request, language }) => {
    const server = await getServer(tx, id)
    profilesOf(server.kind)
    const { ask } = adapterFor(server.kind)
    if (!ask) throw new AppError('bad_request', 'Máy chủ này không soạn được danh sách bot')
    const existing = (await findAgents(tx)).map(({ name }) => name)
    const text = await explain(() =>
      ask(endpointOf(server, null, services), {
        instructions: `${INSTRUCTIONS}\nWrite in ${LANGUAGES[language]} unless the request is clearly in another language.\nExisting names: ${JSON.stringify(existing)}`,
        input: request,
      }),
    )
    const reply = Reply.safeParse(text)
    if (!reply.success || reply.data.bots.length === 0) {
      throw new AppError('bad_request', 'Bot chưa soạn được danh sách, thử viết rõ hơn')
    }
    return {
      items: reply.data.bots.slice(0, MAX_DRAFTS).map(({ name, role, instructions }) => ({
        name: name.slice(0, 60),
        role: role.slice(0, 120),
        instructions,
      })),
    }
  },
})
