import { getFile } from './operations/get-file'

export { readFile, removeFilesOf, removeUnsentFiles, saveAgentFile } from './file-store'
export {
  attachFiles,
  filesOfMessages,
  filesOfTable,
  findReadableFile,
  releaseFiles,
  shareFiles,
  toFileInfo,
} from './files.repo'
export { describeFilePaths } from './openapi'
export { registerFiles } from './route'
export const fileOperations = [getFile]
