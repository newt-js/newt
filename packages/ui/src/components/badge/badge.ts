import { ChangeDetectionStrategy } from '@angular/core'
import { Component }               from '@angular/core'
import { ViewEncapsulation }       from '@angular/core'
import { computed }                from '@angular/core'
import { input }                   from '@angular/core'
import type { ClassValue }         from 'clsx'
// --------------------------------------------------------
import { mergeClasses }            from '../../utils/merge-classes'
import type { UiBadgeVariant }     from './badge.variants'
import { badgeVariants }           from './badge.variants'

@Component({
  selector: 'ui-badge, a[ui-badge]',
  template: `
    <ng-content />
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    '[class]': 'classes()',
    '[attr.data-variant]': 'variant()',
    'data-slot': 'badge',
  },
  exportAs: 'uiBadge',
})
export class UiBadge {
  readonly variant = input<UiBadgeVariant>('default')

  readonly class = input<ClassValue>('')

  protected readonly classes = computed(() => mergeClasses(badgeVariants({ variant: this.variant() }), this.class()))
}
