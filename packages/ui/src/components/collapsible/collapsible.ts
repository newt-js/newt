import { ChangeDetectionStrategy }    from '@angular/core'
import { Component }                  from '@angular/core'
import { Directive }                  from '@angular/core'
import { ElementRef }                 from '@angular/core'
import { ViewEncapsulation }          from '@angular/core'
import { booleanAttribute }           from '@angular/core'
import { computed }                   from '@angular/core'
import { effect }                     from '@angular/core'
import { inject }                     from '@angular/core'
import { input }                      from '@angular/core'
import { output }                     from '@angular/core'
import { signal }                     from '@angular/core'
import type { ClassValue }            from 'clsx'
// --------------------------------------------------------
import { UiId }                       from '../../core'
import { mergeClasses }               from '../../utils/merge-classes'
import { collapsibleContentVariants } from './collapsible.variants'
import { collapsibleVariants }        from './collapsible.variants'

/**
 * A directive, not a component, so it can share an element with one, as in `<li ui-sidebar-menu-item ui-collapsible>`:
 * two components on one node is an Angular error (NG0300).
 */
@Directive({
  selector: 'ui-collapsible, [ui-collapsible]',
  host: {
    'data-slot': 'collapsible',
    '[class]': 'classes()',
    '[attr.data-state]': "isOpen() ? 'open' : 'closed'",
    '[attr.data-disabled]': "disabled() ? '' : null",
  },
  hostDirectives: [UiId],
  exportAs: 'uiCollapsible',
})
export class UiCollapsible {
  private readonly uniqueId = inject(UiId)
  private readonly isElement = inject(ElementRef<HTMLElement>).nativeElement.tagName.toLowerCase() === 'ui-collapsible'

  readonly open = input(false, { transform: booleanAttribute })
  readonly disabled = input(false, { transform: booleanAttribute })
  readonly class = input<ClassValue>('')

  readonly openChange = output<boolean>()

  private readonly internalOpen = signal(false)

  /** Current state of the panel. Readonly for consumers — drive it through `open` or `toggle()`. */
  readonly isOpen = this.internalOpen.asReadonly()

  /** Stable id of the projected content, wired into the trigger's `aria-controls`. */
  readonly contentId = computed(() => `${this.uniqueId.id()}-content`)

  protected readonly classes = computed(() =>
    mergeClasses(collapsibleVariants({ isElement: this.isElement }), this.class()),
  )

  constructor() {
    effect(() => {
      this.internalOpen.set(this.open())
    })
  }

  toggle(): void {
    this.setOpen(!this.internalOpen())
  }

  setOpen(open: boolean): void {
    if (this.disabled() || this.internalOpen() === open) {
      return
    }

    this.internalOpen.set(open)
    this.openChange.emit(open)
  }
}

@Directive({
  selector: '[ui-collapsible-trigger]',
  host: {
    'data-slot': 'collapsible-trigger',
    type: 'button',
    '[attr.aria-controls]': 'collapsible.contentId()',
    '[attr.aria-expanded]': 'collapsible.isOpen()',
    '[attr.data-state]': "collapsible.isOpen() ? 'open' : 'closed'",
    '[attr.data-disabled]': "collapsible.disabled() ? '' : null",
    '[attr.disabled]': 'collapsible.disabled() ? true : null',
    '(click)': 'collapsible.toggle()',
  },
  exportAs: 'uiCollapsibleTrigger',
})
export class UiCollapsibleTrigger {
  protected readonly collapsible = inject(UiCollapsible)
}

@Component({
  selector: 'ui-collapsible-content',
  template: `
    <div class="overflow-hidden">
      <ng-content />
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    'data-slot': 'collapsible-content',
    '[class]': 'classes()',
    '[id]': 'collapsible.contentId()',
    '[attr.data-state]': "collapsible.isOpen() ? 'open' : 'closed'",
  },
  exportAs: 'uiCollapsibleContent',
})
export class UiCollapsibleContent {
  protected readonly collapsible = inject(UiCollapsible)

  readonly class = input<ClassValue>('')

  protected readonly classes = computed(() =>
    mergeClasses(collapsibleContentVariants({ isOpen: this.collapsible.isOpen() }), this.class()),
  )
}
