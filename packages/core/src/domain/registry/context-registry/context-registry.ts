export type RegisteredModule = {
  instance: { readonly name: string }
  className: string
  deps: object | undefined
  useCases: Map<string, object>
}

export type RegisteredSubscription = {
  event: string
  strategy: 'handler' | 'fire-and-forget'
  queue: string | null
  attempts: number | null
  filtered: boolean | null
}

/** What a context holds: its modules and their use cases, the crons of its schedules, and the subscriptions to its events. */
export class ContextRegistry {

  private readonly modules = new Map<string, RegisteredModule>()
  private readonly cronOf = new Map<string, string>()
  private readonly subscribed = new Set<RegisteredSubscription>()

  constructor(readonly context: string) {}

  module(instance: { readonly name: string }, deps?: object): void {
    this.modules.set(instance.name, { instance, className: instance.constructor.name, deps, useCases: new Map() })
  }

  useCase(instance: { readonly name: string }, name: string, options: object = {}): void {
    let module = this.modules.get(instance.name)
    if (module?.instance !== instance) {
      this.module(instance)
      module = this.modules.get(instance.name)!
    }
    module.useCases.set(name, options)
  }

  isUseCase(name: string): boolean {
    const dot = name.indexOf('.')
    return this.modules.get(name.slice(0, dot))?.useCases.has(name.slice(dot + 1)) ?? false
  }

  schedule(name: string, cron: string): void {
    this.cronOf.set(name, cron)
  }

  subscription(subscription: RegisteredSubscription): () => void {
    this.subscribed.add(subscription)
    return () => this.subscribed.delete(subscription)
  }

  get registeredModules(): RegisteredModule[] {
    return [...this.modules.values()]
  }

  cron(event: string): string | undefined {
    return this.cronOf.get(event)
  }

  get subscriptions(): RegisteredSubscription[] {
    return [...this.subscribed]
  }
}
