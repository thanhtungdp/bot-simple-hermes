import type { AgentEvent, AgentPrompt, RunOutcome } from '@simple/agent-core'
import { z } from 'zod'

const text = z.string().nullish()

/** Chỉ khai báo trường Simple dùng. Hermes thêm trường hay thêm loại sự kiện mới vẫn chạy bình thường. */
const HermesEvent = z.looseObject({
  event: z.string(),
  seq: z.number().optional(),
  delta: text,
  tool: text,
  preview: text,
  tool_call_id: text,
  error: z.union([z.string(), z.boolean()]).nullish(),
  output: text,
  request_id: text,
  prompt_id: text,
  execution_generation: z.number().nullish(),
  command: text,
  description: text,
  question: text,
  choices: z.array(z.string()).nullish(),
})
export type HermesEvent = z.infer<typeof HermesEvent>

export const HermesRun = z.looseObject({ status: z.string(), output: text, error: text })

export const PromptContext = z.object({ generation: z.number().nullable() })

export function parseEvent(data: string): HermesEvent | undefined {
  try {
    return HermesEvent.safeParse(JSON.parse(data)).data
  } catch {
    return undefined
  }
}

export function toOutcome(
  status: string,
  output?: string | null,
  error?: unknown,
): RunOutcome | undefined {
  if (status === 'completed') return { status: 'completed', text: output ?? '', files: [] }
  if (status === 'cancelled') return { status: 'stopped' }
  if (status === 'failed' || status === 'interrupted') {
    return {
      status: 'failed',
      error: typeof error === 'string' && error ? error : 'Hermes dừng giữa chừng',
    }
  }
  return undefined
}

function toPrompt(event: HermesEvent): AgentPrompt | undefined {
  const externalId = event.request_id || event.prompt_id
  if (!externalId) return undefined
  const context: z.infer<typeof PromptContext> = { generation: event.execution_generation ?? null }
  const choices = event.choices ?? []
  if (event.event === 'clarify.request') {
    return {
      externalId,
      kind: 'question',
      title: event.question || 'Bot cần hỏi thêm',
      detail: null,
      choices,
      context,
    }
  }
  return {
    externalId,
    kind: 'approval',
    title: event.description || 'Bot xin phép làm việc này',
    detail: event.command || null,
    choices: choices.length > 0 ? choices : ['once', 'deny'],
    context,
  }
}

/** Công cụ không kèm mã lượt gọi thì ghép theo tên, vì Hermes chạy các lượt đó lần lượt. */
const stepId = (event: HermesEvent) => event.tool_call_id || `tool:${event.tool}`

export function toAgentEvent(event: HermesEvent): AgentEvent | undefined {
  switch (event.event) {
    case 'message.delta':
      return event.delta ? { type: 'text', delta: event.delta } : undefined
    case 'tool.started':
      return {
        type: 'step',
        externalId: stepId(event),
        status: 'running',
        label: event.tool || 'công cụ',
        detail: event.preview || null,
      }
    case 'tool.completed':
      return { type: 'step', externalId: stepId(event), status: event.error ? 'failed' : 'done' }
    case 'approval.request':
    case 'clarify.request': {
      const prompt = toPrompt(event)
      return prompt && { type: 'prompt', prompt }
    }
    default: {
      const [, status] = /^run\.(\w+)$/.exec(event.event) ?? []
      const outcome = status && toOutcome(status, event.output, event.error)
      return outcome ? { type: 'finished', outcome } : undefined
    }
  }
}
