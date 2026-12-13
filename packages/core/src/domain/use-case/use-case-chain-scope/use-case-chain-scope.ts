import { runtimeScope } from '../../scope/runtime-scope/runtime-scope'

type UseCaseLink = { context: string, module: string, useCase: string }

/** The use case the work runs in, and the one that started the chain it belongs to. */
export const useCaseChainScope = runtimeScope<{ root: UseCaseLink, current: UseCaseLink, retry: { allowed: boolean } }>('use-case-chain')
