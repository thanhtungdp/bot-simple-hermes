import {
  getRecord,
  queryRecords,
  recordHistory,
  relatedRecords,
  summarizeRecords,
} from './operations/read'
import {
  createRecordsOp,
  deleteRecordsOp,
  restoreRecordsOp,
  updateRecordsOp,
  upsertRecordsOp,
} from './operations/write'

export { contextFor, readRecord } from './records.repo'
export { createRecords } from './write'
export const recordOperations = [
  queryRecords,
  summarizeRecords,
  getRecord,
  relatedRecords,
  recordHistory,
  createRecordsOp,
  updateRecordsOp,
  upsertRecordsOp,
  deleteRecordsOp,
  restoreRecordsOp,
]
