export type ObservedUseCase = {
  name: string
  module: string
  context: string
}

export interface Observability {
  useCase<T>(call: ObservedUseCase, run: (attempt: UseCaseAttempt) => Promise<T>): Promise<T>
  warn(message: string, fields: Record<string, unknown>): void
}

export type UseCaseAttempt = {
  retrying(error: unknown, attempt: number): void
}

export const noObservability: Observability = {
  useCase: (_, run) => run({ retrying: () => {} }),
  warn: () => {},
}
