import { ChangeDetectionStrategy }    from '@angular/core'
import { Component }                  from '@angular/core'
import { ViewEncapsulation }          from '@angular/core'
import { booleanAttribute }           from '@angular/core'
import { computed }                   from '@angular/core'
import { inject }                     from '@angular/core'
import { input }                      from '@angular/core'
import type { ClassValue }            from 'clsx'
// --------------------------------------------------------
import { mergeClasses }               from '../../utils/merge-classes'
import { UiDropdownService }          from './dropdown.service'
import type { UiDropdownItemVariant } from './dropdown.variants'
import { dropdownItemVariants }       from './dropdown.variants'

@Component({
  selector: 'ui-dropdown-menu-item, [ui-dropdown-menu-item]',
  template: `
    <ng-content />
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    '[class]': 'classes()',
    'data-slot': 'dropdown-menu-item',
    '[attr.data-disabled]': 'disabled() || null',
    '[attr.data-variant]': 'variant()',
    '[attr.data-inset]': 'inset() || null',
    '[attr.aria-disabled]': 'disabled()',
    '(click.prevent-with-stop)': 'onClick()',
    role: 'menuitem',
    tabindex: '-1',
  },
  exportAs: 'uiDropdownMenuItem',
})
export class UiDropdownMenuItem {
  private readonly dropdownService = inject(UiDropdownService)

  readonly variant = input<UiDropdownItemVariant>('default')
  readonly inset = input(false, { transform: booleanAttribute })

  readonly disabled = input(false, { transform: booleanAttribute })

  readonly class = input<ClassValue>('')

  onClick() {
    if (this.disabled()) {
      return
    }

    setTimeout(() => {
      this.dropdownService.closeAndFocusTrigger()
    }, 0)
  }


  protected readonly classes = computed(() =>
    mergeClasses(
      dropdownItemVariants({
        variant: this.variant(),
        inset: this.inset(),
      }),
      this.class(),
    ),
  )
}
