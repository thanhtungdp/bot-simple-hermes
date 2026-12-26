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
