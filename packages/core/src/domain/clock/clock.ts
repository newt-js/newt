import { runtimeScope } from '../scope/scope'

export type Clock = { now(): Date }

export const systemClock: Clock = { now: () => new Date() }

export const clockScope = runtimeScope<Clock>('clock')

export function now(): Date {
  return (clockScope.get() ?? systemClock).now()
}
