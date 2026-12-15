import { ChangeDetectionStrategy } from '@angular/core'
import { Component }               from '@angular/core'
import { ElementRef }              from '@angular/core'
import { ViewEncapsulation }       from '@angular/core'
import { booleanAttribute }        from '@angular/core'
import { computed }                from '@angular/core'
import { inject }                  from '@angular/core'
import { input }                   from '@angular/core'
import { linkedSignal }            from '@angular/core'
import { signal }                  from '@angular/core'
import { NgIcon }                  from '@ng-icons/core'
import { provideIcons }            from '@ng-icons/core'
import { lucideCheck }             from '@ng-icons/lucide'
import type { ClassValue }         from 'clsx'
// --------------------------------------------------------
import { mergeClasses }            from '../../utils/merge-classes'
import { noopFn }                  from '../../utils/noop'
import type { UiSelectItemMode }   from './select.variants'
import { selectItemIconVariants }  from './select.variants'
import { selectItemStateVariants } from './select.variants'
import { selectItemVariants }      from './select.variants'

// The select as its items see it, declared here because importing UiSelect would be circular.
interface SelectHost {
  selectedValue(): string[]
  selectItem(value: string, label: string): void
  navigateTo(): void
}

@Component({
  selector: 'ui-select-item, [ui-select-item]',
  imports: [NgIcon],
  template: `
    <span data-slot="select-item-indicator" [class]="iconClasses()">
      @if (isSelected()) {
        <ng-icon
          name="lucideCheck"
          class="size-4! text-current"
          [strokeWidth]="strokeWidth()"
          aria-hidden="true"
          data-testid="check-icon"
        />
      }
    </span>
    <span data-slot="select-item-text" class="truncate">
      <ng-content />
    </span>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  viewProviders: [provideIcons({ lucideCheck })],
  host: {
    role: 'option',
    tabindex: '-1',
    'data-slot': 'select-item',
    '[class]': 'classes()',
    '[attr.value]': 'value()',
    '[attr.data-disabled]': 'disabled() ? "" : null',
    '[attr.data-selected]': 'isSelected() ? "" : null',
    '[attr.aria-disabled]': 'disabled()',
    '[attr.aria-selected]': 'isSelected()',
    '(click)': 'onClick()',
    '(mouseenter)': 'onMouseEnter()',
    '(keydown.{tab}.prevent)': 'noopFn',
  },
  exportAs: 'uiSelectItem',
})
export class UiSelectItem {
  readonly elementRef = inject(ElementRef<HTMLElement>)

  readonly value = input.required<string>()
  readonly disabled = input(false, { transform: booleanAttribute })
  readonly class = input<ClassValue>('')

  private readonly select = signal<SelectHost | null>(null)
  noopFn = noopFn

  readonly label = linkedSignal<string>(() => {
    const element = this.elementRef.nativeElement
    return (element.textContent ?? element.innerText)?.trim() ?? ''
  })

  readonly mode = signal<UiSelectItemMode>('normal')

  protected readonly classes = computed(() =>
    mergeClasses(selectItemVariants({ mode: this.mode() }), selectItemStateVariants(), this.class()),
  )

  protected readonly iconClasses = computed(() => mergeClasses(selectItemIconVariants({ mode: this.mode() })))

  protected readonly strokeWidth = computed(() => (this.mode() === 'compact' ? 3 : 2))

  protected readonly isSelected = computed(() => this.select()?.selectedValue().includes(this.value()) ?? false)

  setSelectHost(selectHost: SelectHost) {
    this.select.set(selectHost)
  }

  onMouseEnter() {
    if (this.disabled()) {
      return
    }
    this.select()?.navigateTo()
  }

  onClick() {
    if (this.disabled()) {
      return
    }
    this.select()?.selectItem(this.value(), this.label())
  }
}
