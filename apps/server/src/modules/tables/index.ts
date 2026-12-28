import { getBaseAccess, setBaseAccess, setGroupLimits, setRowRules } from './operations/access'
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
import { setLabels } from './operations/labels'
import { getTable, listBases } from './operations/read'
import { setViewAudience, shareBase } from './operations/share'
import { createTable, deleteTable, restoreTable, updateTable } from './operations/tables'
import { listTrash } from './operations/trash'
import { createView, deleteView, updateView } from './operations/views'

export { levelIn, reachableBases, readersAmong, requireBase } from './access'
export { announce } from './announce'
export { viewsFor } from './audience'
export {
  ARRAY_TYPES,
  columnOf,
  isJoined,
  isStored,
  isTextual,
  pointOf,
  type StoredField,
  searchText,
  slotOf,
  sortKey,
  storeOf,
} from './columns'
export { Lift, lifting } from './formula/lift'
export { linkTitle } from './formula/title'
export { assertReadOnly, keepInside, type OwnValue, ownValues, startWriting } from './row-rules'
export { createSweeper } from './sweep'
export {
  findField,
  findFields,
  findTables,
  insertField,
  insertTable,
  insertView,
  type LoadedTable,
  loadTable,
  loadTableUnchecked,
  openTableRows,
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
export { isVeiled, type Veil } from './veil'
export { viewConfig } from './view-config'
export { withheldFields } from './withheld'
export { insertBase, showBase }
export const tableOperations = [
  listBases,
  createBase,
  updateBase,
  deleteBase,
  restoreBase,
  getBaseAccess,
  setBaseAccess,
  setRowRules,
  setGroupLimits,
  shareBase,
  setViewAudience,
  getTable,
  createTable,
  updateTable,
  deleteTable,
  restoreTable,
  setLabels,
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
