import { getBaseAccess, setBaseAccess } from './operations/access'
import {
  createBase,
  deleteBase,
  insertBase,
  restoreBase,
  showBase,
  updateBase,
} from './operations/bases'
import { createField, deleteField, restoreField, updateField } from './operations/fields'
import { checkFormulaOp, listFormulaColumns } from './operations/formulas'
import { getTable, listBases } from './operations/read'
import { createTable, deleteTable, restoreTable, updateTable } from './operations/tables'
import { listTrash } from './operations/trash'
import { createView, deleteView, updateView } from './operations/views'

export { reachableBases, readersAmong, requireBase } from './access'
export { announce } from './announce'
export {
  ARRAY_TYPES,
  columnOf,
  isJoined,
  isStored,
  isTextual,
  type StoredField,
  searchText,
  slotOf,
  sortKey,
  storeOf,
} from './columns'
export { createSweeper } from './sweep'
export {
  findField,
  findFields,
  findTables,
  findViews,
  insertField,
  insertTable,
  insertView,
  type LoadedTable,
  loadTable,
  loadTableUnchecked,
  publicField,
} from './tables.repo'
export { createPurger } from './trash.repo'
export { createTuner } from './tuner'
export {
  choiceOf,
  type Directory,
  displayValue,
  loadDirectory,
  readValue,
  type StoredValue,
} from './values'
export { viewConfig } from './view-config'
export { insertBase, showBase }
export const tableOperations = [
  listBases,
  createBase,
  updateBase,
  deleteBase,
  restoreBase,
  getBaseAccess,
  setBaseAccess,
  getTable,
  createTable,
  updateTable,
  deleteTable,
  restoreTable,
  createField,
  updateField,
  deleteField,
  restoreField,
  checkFormulaOp,
  listFormulaColumns,
  createView,
  updateView,
  deleteView,
  listTrash,
]
