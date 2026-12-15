import { Injectable }       from '@angular/core'
import type { TemplateRef } from '@angular/core'
import { computed }         from '@angular/core'
import { signal }           from '@angular/core'

/** Direction the content slides in from when moving between two triggers. */
export type UiNavigationMenuMotion = 'from-start' | 'from-end' | null

export interface UiNavigationMenuActiveTrigger {
  /** Position of the trigger in the list; gives the slide direction. */
  index: number
  template: TemplateRef<void>
  element: HTMLElement
}

// One per `<ui-navigation-menu>`: which trigger owns the shared viewport, and where the last move came from.
@Injectable()
export class UiNavigationMenuService {
  private readonly activeTrigger = signal<UiNavigationMenuActiveTrigger | null>(null)
  private readonly previousIndex = signal<number | null>(null)
  private nextIndex = 0
  private closeTimeout: ReturnType<typeof setTimeout> | null = null

  readonly viewport = signal(true)
  readonly hoverDelay = signal(100)
  /** The root's host, which the indicator positions itself against. */
  readonly rootElement = signal<HTMLElement | null>(null)

  readonly active = this.activeTrigger.asReadonly()
  readonly isOpen = computed(() => this.activeTrigger() !== null)
  readonly activeTemplate = computed(() => this.activeTrigger()?.template ?? null)

  readonly motion = computed<UiNavigationMenuMotion>(() => {
    const current = this.activeTrigger()
    const previous = this.previousIndex()

    if (!current || previous === null || previous === current.index) {
      return null
    }

    return previous < current.index ? 'from-end' : 'from-start'
  })

  registerTrigger(): number {
    return this.nextIndex++
  }

  open(trigger: UiNavigationMenuActiveTrigger): void {
    this.cancelScheduledClose()

    const current = this.activeTrigger()

    if (current?.index === trigger.index) {
      // Same trigger: refresh its template without replaying the slide.
      if (current.template !== trigger.template) {
        this.activeTrigger.set(trigger)
      }
      return
    }

    this.previousIndex.set(current?.index ?? null)
    this.activeTrigger.set(trigger)
  }

  close(index?: number): void {
    this.cancelScheduledClose()

    const current = this.activeTrigger()
    if (!current) {
      return
    }
    if (index !== undefined && current.index !== index) {
      return
    }

    // Cleared so the next opening fades in instead of sliding from a stale position.
    this.previousIndex.set(null)
    this.activeTrigger.set(null)
  }

  // Deferred, so the pointer can travel from the trigger to the viewport before the popup goes. `open()` and
  // `cancelScheduledClose()` call it off.
  scheduleClose(index?: number): void {
    this.cancelScheduledClose()
    this.closeTimeout = setTimeout(() => {
      this.closeTimeout = null
      this.close(index)
    }, this.hoverDelay())
  }

  cancelScheduledClose(): void {
    if (this.closeTimeout === null) {
      return
    }

    clearTimeout(this.closeTimeout)
    this.closeTimeout = null
  }

  isActive(index: number): boolean {
    return this.activeTrigger()?.index === index
  }
}
