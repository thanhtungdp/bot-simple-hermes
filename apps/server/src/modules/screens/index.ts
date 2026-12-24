import { handBackScreen, takeScreen, watchScreen } from './operations/control-screen'
import { installProgress, installScreen } from './operations/install-screen'
import { screenStatus } from './operations/screen-status'
import { setAutoStart } from './operations/set-auto-start'
import { startScreen } from './operations/start-screen'
import { stopScreen } from './operations/stop-screen'

export { registerScreens } from './route'
export const screenOperations = [
  screenStatus,
  startScreen,
  stopScreen,
  setAutoStart,
  installScreen,
  installProgress,
  watchScreen,
  takeScreen,
  handBackScreen,
]
