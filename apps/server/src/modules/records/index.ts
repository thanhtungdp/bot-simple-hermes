import { resolveMapLink } from './operations/map-link'
import {
  getRecord,
  groupedRecords,
  mappedRecords,
  queryRecords,
  recordHistory,
  relatedRecords,
  summarizeRecords,
  wholeTable,
} from './operations/read'
import {
  createRecordsOp,
  deleteRecordsOp,
  importRecordsOp,
  restoreRecordsOp,
  updateRecordsOp,
  upsertRecordsOp,
} from './operations/write'

export { matchingRecords } from './matching'
export { contextFor, findPage, readRecord } from './records.repo'
export { summarize } from './summary'
export { createRecords } from './write'
export const recordOperations = [
  queryRecords,
  summarizeRecords,
  groupedRecords,
  mappedRecords,
  resolveMapLink,
  getRecord,
  wholeTable,
  relatedRecords,
  recordHistory,
  createRecordsOp,
  updateRecordsOp,
  upsertRecordsOp,
  importRecordsOp,
  deleteRecordsOp,
  restoreRecordsOp,
]
export { describeExportPaths } from './export/openapi'
export { registerExports } from './export/route'
