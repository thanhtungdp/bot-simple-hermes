import { buffer } from 'node:stream/consumers'
import { AgentError, type InputFile, type RunOutcome } from '@simple/agent-core'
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
