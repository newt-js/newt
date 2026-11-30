import { runtimeScope } from '../../../domain/scope/runtime-scope/runtime-scope'
import { Platform }     from '../platform/platform'

export const platformScope = runtimeScope<Platform>('platform')
