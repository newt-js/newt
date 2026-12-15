import { ChangeDetectionStrategy }           from '@angular/core'
import { Component }                         from '@angular/core'
import { ViewEncapsulation }                 from '@angular/core'
import { booleanAttribute }                  from '@angular/core'
import { computed }                          from '@angular/core'
import { inject }                            from '@angular/core'
import { input }                             from '@angular/core'
import type { ClassValue }                   from 'clsx'
// --------------------------------------------------------
import { mergeClasses }                      from '../../utils/merge-classes'
import { ZardDropdownService }               from './dropdown.service'
import type { ZardDropdownItemTypeVariants } from './dropdown.variants'
import { dropdownItemVariants }              from './dropdown.variants'

@Component({
  selector: 'z-dropdown-menu-item, [z-dropdown-menu-item]',
  template: `
    <ng-content />
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    '[class]': 'classes()',
    'data-slot': 'dropdown-menu-item',
    '[attr.data-disabled]': 'isDisabled() || null',
    '[attr.data-variant]': 'itemVariant()',
    '[attr.data-inset]': 'isInset() || null',
    '[attr.aria-disabled]': 'isDisabled()',
    '(click.prevent-with-stop)': 'onClick()',
    role: 'menuitem',
    tabindex: '-1',
  },
  exportAs: 'zDropdownMenuItem',
})
export class ZardDropdownMenuItemComponent {
  private readonly dropdownService = inject(ZardDropdownService);

  readonly variant = input<ZardDropdownItemTypeVariants>('default');
  readonly zType = input<ZardDropdownItemTypeVariants | undefined>(undefined);
  readonly zVariant = input<ZardDropdownItemTypeVariants | undefined>(undefined);
  readonly inset = input(false, { transform: booleanAttribute });
  readonly zInset = input<boolean | undefined, unknown>(undefined, {
    transform: value => (value === undefined ? undefined : booleanAttribute(value)),
  });

  readonly disabled = input(false, { transform: booleanAttribute });
  readonly zDisabled = input<boolean | undefined, unknown>(undefined, {
    transform: value => (value === undefined ? undefined : booleanAttribute(value)),
  });

  readonly class = input<ClassValue>('');

  onClick() {
    if (this.isDisabled()) {
      return;
    }

    setTimeout(() => {
      this.dropdownService.closeAndFocusTrigger();
    }, 0);
  }

  protected readonly isDisabled = computed(() => this.zDisabled() ?? this.disabled());
  protected readonly itemVariant = computed(() => this.zType() ?? this.zVariant() ?? this.variant());
  protected readonly isInset = computed(() => this.zInset() ?? this.inset());

  protected readonly classes = computed(() =>
    mergeClasses(
      dropdownItemVariants({
        variant: this.itemVariant(),
        inset: this.isInset(),
      }),
      this.class(),
    ),
  );
}
