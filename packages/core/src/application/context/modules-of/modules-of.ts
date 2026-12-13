import type { Module } from '../../../domain/module/module/module'

/** The modules of each context, as its constructor was given them: kept here, not in a field another context could read. */
const held = new WeakMap<object, Readonly<Record<string, Module>>>()

/** Keeps a context's modules: its constructor does it, with every module it holds, published or not. */
export function holdModules(context: object, modules: Readonly<Record<string, Module>>): void {
  held.set(context, modules)
}

/**
 * Every module of a context, by name, for its own pages. Not exported from `@newt-js/core/application`: another
 * context reaches only the modules a context publishes, never this.
 */
export function modulesOf(context: object): Readonly<Record<string, Module>> {
  return held.get(context) ?? {}
}
