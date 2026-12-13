import type { ObservedUseCase } from './observed-use-case'

export interface Observability {
  useCase<T>(call: ObservedUseCase, run: (attempt: UseCaseAttempt) => Promise<T>): Promise<T>
  warn(message: string, fields: Record<string, unknown>): void
}

export type UseCaseAttempt = {
  retrying(error: unknown, attempt: number): void
}
