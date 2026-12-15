import { ChangeDetectionStrategy }       from '@angular/core'
import { Component }                     from '@angular/core'
import { DestroyRef }                    from '@angular/core'
import { ElementRef }                    from '@angular/core'
import type { OnInit }                   from '@angular/core'
import { ViewEncapsulation }             from '@angular/core'
import { afterNextRender }               from '@angular/core'
import { booleanAttribute }              from '@angular/core'
import { computed }                      from '@angular/core'
import { inject }                        from '@angular/core'
import { input }                         from '@angular/core'
import { signal }                        from '@angular/core'
import { NgIcon }                        from '@ng-icons/core'
import { provideIcons }                  from '@ng-icons/core'
import { lucideCheck }                   from '@ng-icons/lucide'
import type { ClassValue }               from 'clsx'
// --------------------------------------------------------
import { mergeClasses }                  from '../../utils/merge-classes'
import type { UiComboboxItemRef }        from './combobox.types'
import { UiComboboxRoot }                from './combobox.types'
import type { UiComboboxItemVariant }    from './combobox.variants'
import { comboboxItemIndicatorVariants } from './combobox.variants'
import { comboboxItemVariants }          from './combobox.variants'

let nextComboboxItemId = 0

@Component({
  selector: 'ui-combobox-item, [ui-combobox-item]',
  imports: [NgIcon],
  template: `
    <ng-content />
    @if (selected()) {
      <span [class]="indicatorClasses()">
        <ng-icon name="lucideCheck" class="pointer-events-none" aria-hidden="true" />
      </span>
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  viewProviders: [provideIcons({ lucideCheck })],
  host: {
    role: 'option',
    'data-slot': 'combobox-item',
    '[attr.aria-disabled]': 'disabled() ? "true" : null',
    '[attr.aria-selected]': 'selected()',
    '[attr.data-disabled]': 'disabled() ? "" : null',
    '[attr.data-highlighted]': 'highlighted() ? "" : null',
    '[attr.data-selected]': 'selected() ? "" : null',
    '[attr.data-value]': 'value()',
    '[attr.data-variant]': 'variant()',
    '[attr.hidden]': 'isHidden() ? "" : null',
    '[class]': 'classes()',
    '[id]': 'id',
    '(click)': 'onClick()',
    '(mousedown)': 'onMousedown($event)',
    '(mouseenter)': 'onMouseEnter()',
  },
  exportAs: 'uiComboboxItem',
})
export class UiComboboxItem implements UiComboboxItemRef, OnInit {
  private readonly elementRef = inject(ElementRef<HTMLElement>)
  private readonly root = inject(UiComboboxRoot)

  readonly class = input<ClassValue>('')
  readonly value = input.required<string>()
  readonly label = input<string>('')
  readonly disabled = input(false, { transform: booleanAttribute })
  readonly variant = input<UiComboboxItemVariant>('default')

  readonly id = `${this.root.listboxId}-item-${nextComboboxItemId++}`
  readonly element: HTMLElement = this.elementRef.nativeElement

  private readonly projectedLabel = signal('')

  readonly displayLabel = computed(() => this.label() || this.projectedLabel() || this.value())
  readonly selected = computed(() => this.root.isSelected(this.value()))
  readonly highlighted = computed(() => this.root.highlightedItem() === (this as UiComboboxItemRef))
  readonly isHidden = computed(() => !this.root.matchesQuery(this.displayLabel()))

  protected readonly classes = computed(() =>
    mergeClasses(comboboxItemVariants({ variant: this.variant() }), this.isHidden() && 'hidden', this.class()),
  )

  protected readonly indicatorClasses = computed(() => mergeClasses(comboboxItemIndicatorVariants()))

  constructor() {
    inject(DestroyRef).onDestroy(() => this.root.unregisterItem(this))

    afterNextRender(() => {
      const text = (this.element.textContent ?? '').trim()
      if (text) {
        this.projectedLabel.set(text)
      }
    })
  }

  ngOnInit(): void {
    // Registered here, not in the constructor: the root reads `value` (required) of every registered item.
    this.root.registerItem(this)
  }

  protected onClick(): void {
    if (this.disabled()) {
      return
    }
    this.root.selectItem(this)
  }

  protected onMouseEnter(): void {
    if (this.disabled()) {
      return
    }
    this.root.highlightItem(this)
  }

  /** Keeps the focus inside the combobox input while clicking an option. */
  protected onMousedown(event: MouseEvent): void {
    event.preventDefault()
  }
}
