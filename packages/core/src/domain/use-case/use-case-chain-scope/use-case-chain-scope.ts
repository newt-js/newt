import { runtimeScope }     from '../../scope/runtime-scope/runtime-scope'
import type { UseCaseLink } from '../use-case-link'

export const useCaseChainScope = runtimeScope<{ root: UseCaseLink, current: UseCaseLink, retry: { allowed: boolean } }>('use-case-chain')
