import type { ListenerOptions } from '@angular/core'
import { EventManagerPlugin }   from '@angular/platform-browser'

export class UiDebounceEventManagerPlugin extends EventManagerPlugin {
  override supports(eventName: string): boolean {
    return /\.debounce(?:\.|$)/.test(eventName)
  }

  override addEventListener(
    element: HTMLElement,
    eventName: string,
    handler: (event: Event) => void,
    options?: ListenerOptions,
  ): Function {
    // `input.debounce.150`: the delay in ms, 300 when missing or not a number.
    const [event, , delay] = eventName.split('.')
    const parsedDelay = Number.parseInt(delay)
    const resolvedDelay = Number.isNaN(parsedDelay) ? 300 : parsedDelay

    let timeoutId!: ReturnType<typeof setTimeout>
    const listener = (event: Event) => {
      clearTimeout(timeoutId)
      timeoutId = setTimeout(() => handler(event), resolvedDelay)
    }
    const unsubscribe = this.manager.addEventListener(element, event, listener, options)
    return () => {
      clearTimeout(timeoutId)
      unsubscribe()
    }
  }
}
