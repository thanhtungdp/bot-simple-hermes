import { buffer } from 'node:stream/consumers'
import {
  type AgentAdapter,
  type AgentEndpoint,
  AgentError,
  type InputFile,
  type RunOutcome,
} from '@simple/agent-core'
import { type FileInfo, MAX_FILES_PER_MESSAGE } from '@simple/contracts'
import type { Logger } from '../../../platform/logger'
import type { Services } from '../../../platform/services'
import { fileKey, saveAgentFile } from '../../files'
import type { Session } from './execute-run'

export type FinalOutcome =
  | Exclude<RunOutcome, { status: 'completed' }>
  | { status: 'completed'; text: string; fileIds: string[] }

export const inputFiles = ({ storage }: Services, files: FileInfo[]): InputFile[] =>
  files.map(({ id, name, mime, size }) => ({
    name,
    mime,
    size,
    read: async () => {
      const stored = await storage.get(fileKey(id))
      if (!stored) throw new AgentError('rejected', `Không còn nội dung file ${name}`)
      return buffer(stored.body)
    },
  }))

/** Bot nghe tin thoại qua bản chép lời. Không chép được thì bot nhận file ghi âm như file thường. */
export async function hearVoice(
  services: Services,
  { adapter, endpoint }: { adapter: AgentAdapter; endpoint: AgentEndpoint },
  { input, files }: { input: string; files: FileInfo[] },
  log: Logger,
): Promise<{ input: string; files: FileInfo[] }> {
  const heard: string[] = []
  const rest: FileInfo[] = []
  for (const file of files) {
    try {
      const [audio] = file.duration && adapter.transcribe ? inputFiles(services, [file]) : []
      const words = audio && (await adapter.transcribe?.(endpoint, audio))
      if (words) heard.push(`[Voice message, transcribed] ${words}`)
      else rest.push(file)
    } catch (error) {
      if (!(error instanceof AgentError)) throw error
      log.warn({ err: error, fileId: file.id }, 'Chưa chép lời được tin thoại')
      rest.push(file)
    }
  }
  return { input: [input, ...heard].filter(Boolean).join('\n'), files: rest }
}

/** Chép file bot tạo ra về kho của Simple. Một file hỏng không làm mất câu trả lời. */
export async function collectFiles(
  services: Services,
  { adapter, endpoint, loaded, externalId }: Session,
  outcome: RunOutcome,
  log: Logger,
): Promise<FinalOutcome> {
  if (outcome.status !== 'completed') return outcome
  const fileIds: string[] = []
  const missing: string[] = []
  for (const path of outcome.files.slice(0, MAX_FILES_PER_MESSAGE)) {
    try {
      const file = await adapter.readFile(endpoint, externalId, path)
      fileIds.push(await saveAgentFile(services, loaded.run.conversationId, file, log))
    } catch (error) {
      log.warn({ err: error }, 'Không lấy được file của bot')
      missing.push(`${path.split(/[\\/]/).at(-1)}: ${(error as Error).message}`)
    }
  }
  missing.push(
    ...outcome.files.slice(MAX_FILES_PER_MESSAGE).map((path) => `${path}: quá nhiều file`),
  )
  const notes = missing.map((line) => `_Chưa lấy được file ${line}_`)
  return { status: 'completed', text: [outcome.text, ...notes].join('\n\n').trim(), fileIds }
}
