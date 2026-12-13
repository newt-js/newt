import type { ReadonlySignal } from '@preact/signals-core'
import type { Signal }         from '@preact/signals-core'
import { computed }            from '@preact/signals-core'
import { signal }              from '@preact/signals-core'

/**
 * A service's state, in one signal. `select` hands out a read-only part of it, so who reads
 * `items` is not told when `loading` changes.
 */
export class Store<STATE extends object> {

  private readonly state: Signal<STATE>

  constructor(private readonly initial: STATE) {
    this.state = signal(initial)
  }

  /** The whole state right now, without subscribing to it. */
  get value(): STATE {
    return this.state.peek()
  }

  select<KEY extends keyof STATE>(key: KEY): ReadonlySignal<STATE[KEY]> {
    return computed(() => this.state.value[key])
  }

  patch(change: Partial<STATE>): void {
    this.state.value = { ...this.state.peek(), ...change }
  }

  update(change: (state: STATE) => Partial<STATE>): void {
    const current = this.state.peek()
    this.state.value = { ...current, ...change(current) }
  }

  reset(): void {
    this.state.value = this.initial
  }
}
