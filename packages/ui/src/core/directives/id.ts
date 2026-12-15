import { Directive }  from '@angular/core'
import { Injectable } from '@angular/core'
import { computed }   from '@angular/core'
import { inject }     from '@angular/core'
import { input }      from '@angular/core'

@Injectable({ providedIn: 'root' })
class UiIdInternalService {
  private counter = 0

  /** Unique for the lifetime of the injector. */
  next(): number {
    return ++this.counter
  }
}

/** A unique id for an element, so a component can pair `for`/`aria-labelledby` without asking the consumer for one. */
@Directive({
  selector: '[uiId]',
  exportAs: 'uiId',
})
export class UiId {
  // Taken once, at construction: a computed could re-run and hand out a new id the DOM never gets.
  private readonly sequence = inject(UiIdInternalService).next()

  /** Prefix for the generated id, so ids read as `checkbox-3` rather than `3`. */
  readonly uiId = input('ssr')

  /** `<prefix>-<n>`, with `n` fixed for the life of the directive. */
  readonly id = computed(() => `${this.uiId()}-${this.sequence}`)
}
