import type { Template } from '../template'
import { agency } from './agency'
import { b2b } from './b2b'
import { bakery } from './bakery'
import { farm } from './farm'
import { install } from './install'
import { rice } from './rice'
import { trade } from './trade'

export const TEMPLATES: readonly Template[] = [b2b, farm, rice, bakery, agency, trade, install]
