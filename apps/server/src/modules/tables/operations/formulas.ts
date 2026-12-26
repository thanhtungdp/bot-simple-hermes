import { FormulaCheck, FormulaChecked, FormulaColumn, Id } from '@simple/contracts'
import { z } from 'zod'
import { defineOperation } from '../../../kernel/operation'
import { formulaColumns, tryFormula } from '../formula/save'
import { loadTable } from '../tables.repo'

export const checkFormulaOp = defineOperation({
  name: 'fields.checkFormula',
  summary: 'Thử một công thức trên vài dòng đầu mà không lưu',
  kind: 'query',
  input: FormulaCheck,
  output: FormulaChecked,
  permission: 'data.build',
  http: { method: 'POST', path: '/v1/tables/:tableId/formula/check' },
  mcp: { expose: true },
  handler: async ({ tx, principal }, { tableId, fieldId, text }) => {
    const table = await loadTable(tx, principal, tableId, { need: 'build' })
    return tryFormula(tx, principal, table, text, fieldId)
  },
})

export const listFormulaColumns = defineOperation({
  name: 'fields.formulaColumns',
  summary: 'Các cột đưa vào công thức được, gồm cả cột của những bảng đang liên kết',
  kind: 'query',
  input: z.object({ tableId: Id, fieldId: Id.optional() }),
  output: z.object({ items: z.array(FormulaColumn) }),
  permission: 'data.build',
  http: { method: 'GET', path: '/v1/tables/:tableId/formula/columns' },
  mcp: { expose: true },
  handler: async ({ tx, principal }, { tableId, fieldId }) => {
    const table = await loadTable(tx, principal, tableId, { need: 'build' })
    return { items: await formulaColumns(tx, principal, table, fieldId) }
  },
})
