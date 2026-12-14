import type { Module } from '../../../domain/module/module/module'
import { Task }        from '../../../domain/module/task/task'
import { Worker }      from '../../../domain/module/worker/worker'
import { ContextBase } from '../context-base/context-base'
import { holdModules } from '../modules-of/modules-of'

export const CONTEXT_BRAND: unique symbol = Symbol.for('@newt-js/core/context')

/** That a value is a bounded context, as another context's module is given it. */
export function isBoundedContext(value: unknown): value is { readonly name: string, readonly [CONTEXT_BRAND]: true } {
  return typeof value === 'object' && value !== null && (value as { [CONTEXT_BRAND]?: unknown })[CONTEXT_BRAND] === true
}

/** What a module was given to use: its deps, as its context's registry keeps them. */
function depsOf(module: Module): object | undefined {
  return module.useCaseRunner.registry.registeredModules.find(each => each.instance === module)?.deps
}

/**
 * A bounded context: it builds its modules in its `static initialize` and holds each in a field,
 * private, or public once it publishes it: another context reaches only those. Every module it
 * is given must be its own, under its own name. The workers and tasks each module holds in its
 * fields run from now on: each worker on its event, with what the module was given, and each task at its cron.
 */
export abstract class BoundedContext<B extends ContextBase = ContextBase> {

  get [CONTEXT_BRAND](): true {
    return true
  }

  protected constructor(
    readonly name: string,
    readonly base: B,
    modules: Readonly<Record<string, Module>> = {},
  ) {
    for (const [key, module] of Object.entries(modules)) {
      const { context } = module.useCaseRunner.registry
      if (context !== name) {
        throw new Error(`The context ${name}: ${module.name} is a module of the context ${context}: a context holds only its own modules`)
      }
      if (module.name !== key) {
        throw new Error(`The context ${name}: ${module.name} is given as ${key}: each module goes under its own name, ${module.name}`)
      }
      for (const value of Object.values(module)) {
        if (value instanceof Worker) module.addWorker(value, depsOf(module) as never)
        if (value instanceof Task) module.addTask(value, base.schedules)
      }
    }
    holdModules(this, modules)
  }

  start(): void {
    this.base.worker.start()
    this.base.schedules.start()
  }

  async stopWorker(deadlineMs?: number): Promise<void> {
    await Promise.all([this.base.schedules.stop(), this.base.worker.stop(deadlineMs)])
  }

  async close(): Promise<void> {
    await this.base.close()
  }

  async stop(): Promise<void> {
    await this.stopWorker()
    await this.close()
  }
}
