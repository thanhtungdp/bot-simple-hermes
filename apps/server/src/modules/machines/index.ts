import { disconnectMachine } from './operations/disconnect-machine'
import { addMachine, renewMachineCode } from './operations/invite'
import { listMachines } from './operations/list-machines'
import { pairMachine } from './operations/pair-machine'

export { lineAddress } from './address'
export { getMachine, isOnline, reachable } from './machines.repo'
export { registerMachines } from './route'
export const machineOperations = [
  addMachine,
  renewMachineCode,
  listMachines,
  disconnectMachine,
  pairMachine,
]
