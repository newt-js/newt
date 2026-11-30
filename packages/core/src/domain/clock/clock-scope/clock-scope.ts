import { runtimeScope } from '../../scope/runtime-scope/runtime-scope'
import type { Clock }   from '../clock'

export const clockScope = runtimeScope<Clock>('clock')
