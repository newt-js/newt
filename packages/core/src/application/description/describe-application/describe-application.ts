import type { BrandedEventEmitter } from '../../../domain/events/domain-event-emitter/domain-event-emitter'
import { isEventEmitter }           from '../../../domain/events/domain-event-emitter/domain-event-emitter'
import { useCaseOfQueue }           from '../../../domain/events/event-of-queue/event-of-queue'
import { isModule }                 from '../../../domain/module/module/module'
import { ContextRegistry }          from '../../../domain/registry/context-registry/context-registry'
import type { RegisteredModule }    from '../../../domain/registry/context-registry/context-registry'
import type { UseCaseOptions }      from '../../../domain/use-case/use-case-runner/use-case-runner'
import { BoundedContext }           from '../../context/bounded-context/bounded-context'
import { isBoundedContext }         from '../../context/bounded-context/bounded-context'
import { ContextBase }              from '../../context/context-base/context-base'

export type ApplicationDescription = {
  version: 3
  contexts: ContextDescription[]
}

export type ContextDescription = {
  name: string
  uses: string[]
  modules: ModuleDescription[]
  subscriptions: SubscriptionDescription[]
}

export type ModuleDescription = {
  id: string
  context: string
  name: string
  className: string
  useCases: UseCaseDescription[]
  events: EventDescription[]
  deps: ModuleDependency[]
}

export type UseCaseDescription = {
  id: string
  name: string
  retryOnConflict: boolean
}

export type EventDescription = {
  id: string
  name: string
  schedule: { cron: string } | null
}

export type ModuleDependency =
  | { name: string, kind: 'module', target: string }
  | { name: string, kind: 'context', target: string }
  | { name: string, kind: 'events', target: string | null, events: string[] }
  | { name: string, kind: 'port', target: null }

export type SubscriptionDescription = {
  event: string
  strategy: 'handler' | 'fire-and-forget'
  queue: string | null
  handler: string | null
  attempts: number | null
  filtered: boolean | null
}

/** Who owns each event emitter: the id of the module that tells it, `<context>/<module>`. */
type Owners = Map<BrandedEventEmitter, string>

/** The contexts of an application, each with its modules, what they depend on, and the subscriptions to its events. */
export function describeApplication(contexts: readonly (ContextBase | BoundedContext)[]): ApplicationDescription {
  const registries = contexts.map(each => ('base' in each ? each.base : each).useCaseRunner.registry)
  const owners: Owners = new Map()
  for (const registry of registries) {
    for (const module of registry.registeredModules) {
      for (const emitter of emittersOf(module)) {
        owners.set(emitter, `${registry.context}/${module.instance.name}`)
      }
    }
  }
  return { version: 3, contexts: registries.map(registry => describeContext(registry, owners)) }
}

function describeContext(registry: ContextRegistry, owners: Owners): ContextDescription {
  const { context } = registry
  const modules = registry.registeredModules.map(module => describeModule(registry, module, owners))
  const uses = new Set(modules.flatMap(module => module.deps.map(dep => dep.target?.split('/')[0])).filter(each => each !== undefined && each !== context))
  return {
    name: context,
    uses: [...uses] as string[],
    modules,
    subscriptions: registry.subscriptions.map(({ event, strategy, queue, attempts, filtered }) => ({
      event: `${context}/${event}`,
      strategy,
      queue,
      handler: queue === null ? null : useCaseOfQueue(queue) ?? null,
      attempts,
      filtered,
    })),
  }
}

function describeModule(registry: ContextRegistry, module: RegisteredModule, owners: Owners): ModuleDescription {
  const { context } = registry
  const { name } = module.instance
  return {
    id: `${context}/${name}`,
    context,
    name,
    className: module.className,
    useCases: [...module.useCases].map(([useCase, options]) => ({
      id: `${context}/${name}.${useCase}`,
      name: `${name}.${useCase}`,
      retryOnConflict: (options as UseCaseOptions).retryOnConflict ?? true,
    })),
    events: emittersOf(module).map(emitter => {
      const cron = registry.cron(emitter.name)
      return { id: `${context}/${emitter.name}`, name: emitter.name, schedule: cron === undefined ? null : { cron } }
    }),
    deps: module.deps ? dependenciesOf(module.deps, owners) : [],
  }
}

/** The emitters a module holds, alone or in a plain object, but those it was given in its deps. */
function emittersOf(module: RegisteredModule): BrandedEventEmitter[] {
  const given = new Set<unknown>()
  const collect = (value: object, seen: Set<object>): void => {
    seen.add(value)
    for (const inner of Object.values(value)) {
      given.add(inner)
      if (isPlain(inner) && !seen.has(inner)) {
        collect(inner, seen)
      }
    }
  }
  if (module.deps) {
    collect(module.deps, new Set())
  }
  const found = new Set<BrandedEventEmitter>()
  for (const value of Object.values(module.instance as Record<string, unknown>)) {
    if (value === module.deps) {
      continue
    }
    for (const each of isPlain(value) && !isEventEmitter(value) ? Object.values(value) : [value]) {
      if (isEventEmitter(each)) {
        found.add(each)
      }
    }
  }
  return [...found].filter(emitter => !given.has(emitter))
}

/**
 * What a module's deps are: other contexts, modules, and events, known by their brand, however deep plain objects hold
 * them; a group of events of one owner is one dependency, and anything else is a port.
 */
function dependenciesOf(deps: object, owners: Owners): ModuleDependency[] {
  const found: ModuleDependency[] = []
  const walk = (name: string, value: unknown, within: ReadonlySet<object>): void => {
    if (value === undefined || value === null || (typeof value !== 'object' && typeof value !== 'function')) {
      return
    }
    if (within.has(value)) {
      return
    }
    if (isBoundedContext(value)) {
      found.push({ name, kind: 'context', target: value.name })
      return
    }
    if (isModule(value)) {
      found.push({ name, kind: 'module', target: `${value.useCaseRunner.registry.context}/${value.name}` })
      return
    }
    if (isEventEmitter(value)) {
      found.push({ name, kind: 'events', target: owners.get(value) ?? null, events: [value.name] })
      return
    }
    const inner = isPlain(value) ? Object.values(value) : []
    const emitters = inner.filter(isEventEmitter)
    const targets = new Set(emitters.map(emitter => owners.get(emitter) ?? null))
    if (emitters.length > 0 && emitters.length === inner.length && targets.size === 1) {
      found.push({ name, kind: 'events', target: [...targets][0]!, events: emitters.map(emitter => emitter.name) })
    } else if (isPlain(value) && holdsModulesOrEvents(value, new Set())) {
      for (const [key, each] of Object.entries(value)) {
        walk(`${name}.${key}`, each, new Set([...within, value]))
      }
    } else {
      found.push({ name, kind: 'port', target: null })
    }
  }
  for (const [name, value] of Object.entries(deps)) {
    walk(name, value, new Set())
  }
  return found
}

function holdsModulesOrEvents(value: Record<string, unknown>, seen: Set<object>): boolean {
  seen.add(value)
  return Object.values(value).some(each => isModule(each) || isEventEmitter(each) || (isPlain(each) && !seen.has(each) && holdsModulesOrEvents(each, seen)))
}

/** An object literal, or one without a prototype: not an array, a map or a class's instance. */
function isPlain(value: unknown): value is Record<string, unknown> {
  if (typeof value !== 'object' || value === null) {
    return false
  }
  const prototype = Object.getPrototypeOf(value)
  return prototype === Object.prototype || prototype === null
}
