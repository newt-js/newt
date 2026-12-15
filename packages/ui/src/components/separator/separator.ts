import { ChangeDetectionStrategy }  from '@angular/core'
import { Component }                from '@angular/core'
import { ViewEncapsulation }        from '@angular/core'
import { booleanAttribute }         from '@angular/core'
import { computed }                 from '@angular/core'
import { input }                    from '@angular/core'
import type { ClassValue }          from 'clsx'
// --------------------------------------------------------
import { mergeClasses }             from '../../utils/merge-classes'
import type { UiSeparatorVariants } from './separator.variants'
import { separatorVariants }        from './separator.variants'

@Component({
  selector: 'ui-separator',
  template: '',
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    'data-slot': 'separator',
    '[attr.data-orientation]': 'orientation()',
    '[attr.role]': 'decorative() ? "none" : "separator"',
    '[attr.aria-orientation]': '!decorative() && orientation() === "vertical" ? "vertical" : null',
    '[class]': 'classes()',
  },
  exportAs: 'uiSeparator',
})
export class UiSeparator {
  readonly orientation = input<UiSeparatorVariants['orientation']>('horizontal')
  readonly decorative = input(true, { transform: booleanAttribute })
  readonly class = input<ClassValue>('')

  // A custom element is inline by default; the separator needs a block box.
  protected readonly classes = computed(() => mergeClasses(separatorVariants(), 'block', this.class()))
}
