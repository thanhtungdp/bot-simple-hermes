import {
  createAutomation,
  deleteAutomation,
  listAutomationRuns,
  listAutomations,
  testAutomation,
  updateAutomation,
} from './operations/automations'
import { runAutomation } from './runner'

export { queueAutomations, queueDatedAutomations } from './queue'
export { createAutomationRunner } from './runner'
export const automationOperations = [
  listAutomations,
  createAutomation,
  updateAutomation,
  deleteAutomation,
  listAutomationRuns,
  testAutomation,
  runAutomation,
]
