import type { AgentEvent, AgentPrompt, RunOutcome } from '@simple/agent-core'
import { z } from 'zod'
import { extractMedia } from './media'

const text = z.string().nullish()

/** Câu hỏi đang chờ người trả lời. Cùng một dạng trong sự kiện và khi nối lại phiên. */
export const HermesPrompt = z.looseObject({
  kind: text,
  prompt_id: z.string(),
  execution_generation: z.number(),
  command: text,
  description: text,
  question: text,
  choices: z.array(z.string()).nullish(),
})
export type HermesPrompt = z.infer<typeof HermesPrompt>

/** Chỉ khai báo trường Simple dùng, để Hermes thêm trường mới vẫn chạy bình thường. */
export const HermesEvent = z.looseObject({
  type: z.string(),
  session_id: text,
  admission_id: text,
  seq: z.number().optional(),
  payload: z.unknown(),
})
export type HermesEvent = z.infer<typeof HermesEvent>

const Delta = z.looseObject({ text: z.string() })
const Tool = z.looseObject({
  tool_id: z.string(),
  name: text,
  context: text,
  is_error: z.boolean().nullish(),
})
const Complete = z.looseObject({ text: z.unknown(), outcome: text, status: text, error: text })

export const PromptContext = z.object({ generation: z.number() })

const FAILED = 'Hermes dừng giữa chừng'

export function toOutcome(
  outcome: string | null | undefined,
  output: unknown,
  error?: string | null,
): RunOutcome {
  if (outcome === 'completed' || outcome === 'complete') {
    return { status: 'completed', ...extractMedia(typeof output === 'string' ? output : '') }
  }
  if (outcome === 'cancelled' || outcome === 'interrupted') return { status: 'stopped' }
  return { status: 'failed', error: error || (typeof output === 'string' && output) || FAILED }
}

export function toPrompt(raw: HermesPrompt, kind = raw.kind): AgentPrompt {
  const context: z.infer<typeof PromptContext> = { generation: raw.execution_generation }
  const choices = raw.choices ?? []
  if (kind === 'clarify') {
    return {
      externalId: raw.prompt_id,
      kind: 'question',
      title: raw.question || raw.description || 'Bot cần hỏi thêm',
      detail: null,
      choices,
      context,
    }
  }
  return {
    externalId: raw.prompt_id,
    kind: 'approval',
    title: raw.description || 'Bot xin phép làm việc này',
    detail: raw.command || null,
    choices: choices.length > 0 ? choices : ['once', 'deny'],
    context,
  }
}

export function toAgentEvent({ type, payload }: HermesEvent): AgentEvent | undefined {
  switch (type) {
    case 'message.delta': {
      const delta = Delta.safeParse(payload).data?.text
      return delta ? { type: 'text', delta } : undefined
    }
    case 'tool.start':
    case 'tool.complete': {
      const tool = Tool.safeParse(payload).data
      if (!tool) return undefined
      const externalId = tool.tool_id
      if (type === 'tool.complete') {
        return { type: 'step', externalId, status: tool.is_error ? 'failed' : 'done' }
      }
      const label = tool.name || 'công cụ'
      return { type: 'step', externalId, status: 'running', label, detail: tool.context || null }
    }
    case 'approval.request':
    case 'clarify.request': {
      const prompt = HermesPrompt.safeParse(payload).data
      return prompt && { type: 'prompt', prompt: toPrompt(prompt, type.split('.')[0]) }
    }
    case 'message.complete': {
      const done = Complete.safeParse(payload).data
      if (!done) return undefined
      return {
        type: 'finished',
        outcome: toOutcome(done.outcome ?? done.status, done.text, done.error),
      }
    }
    default:
      return undefined
  }
}
