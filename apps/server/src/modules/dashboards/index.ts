import {
  createWidget,
  deleteWidget,
  listWidgets,
  previewWidget,
  suggestDashboard,
  updateWidget,
  widgetData,
} from './operations/widgets'

export { buildDashboard } from './build'
export const dashboardOperations = [
  listWidgets,
  suggestDashboard,
  createWidget,
  updateWidget,
  deleteWidget,
  widgetData,
  previewWidget,
]
