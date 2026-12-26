import type { Template } from '../template'
import { agency } from './agency'
import { b2b } from './b2b'
import { farm } from './farm'
import { install } from './install'
import { trade } from './trade'

export const TEMPLATES: readonly Template[] = [b2b, farm, agency, trade, install]
