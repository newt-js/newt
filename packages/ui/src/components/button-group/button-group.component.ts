import { ChangeDetectionStrategy }      from '@angular/core'
import { Component }                    from '@angular/core'
import { Directive }                    from '@angular/core'
import { ViewEncapsulation }            from '@angular/core'
import { computed }                     from '@angular/core'
import { inject }                       from '@angular/core'
import { input }                        from '@angular/core'
import type { ClassValue }              from 'clsx'
// --------------------------------------------------------
import { mergeClasses }                 from '../../utils/merge-classes'
import { ZardSeparatorComponent }       from '../separator/separator.component'
import type { ZardSeparatorVariants }   from '../separator/separator.variants'
import type { ZardButtonGroupVariants } from './button-group.variants'
import { buttonGroupSeparatorVariants } from './button-group.variants'
import { buttonGroupTextVariants }      from './button-group.variants'
import { buttonGroupVariants }          from './button-group.variants'

@Component({
  selector: 'z-button-group',
  template: `
    <ng-content />
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    role: 'group',
    'data-slot': 'button-group',
    '[class]': 'classes()',
    '[attr.data-orientation]': 'zOrientation()',
    '[attr.aria-orientation]': 'zOrientation()',
  },
  exportAs: 'zButtonGroup',
})
export class ZardButtonGroupComponent {
  readonly zOrientation = input<Required<ZardButtonGroupVariants>['zOrientation']>('horizontal');
  readonly class = input<ClassValue>('');

  protected readonly classes = computed(() =>
    mergeClasses(
      buttonGroupVariants({
        zOrientation: this.zOrientation(),
      }),
      this.class(),
    ),
  );
}

@Component({
  selector: 'z-button-group-separator',
  imports: [ZardSeparatorComponent],
  template: `
    <z-separator [class]="classes()" aria-hidden="true" [zOrientation]="orientation()" />
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    class: 'contents',
    'data-slot': 'button-group-separator',
  },
  exportAs: 'zButtonGroupSeparator',
})
export class ZardButtonGroupSeparatorComponent {
  readonly zOrientation = input<ZardSeparatorVariants['zOrientation']>(null);
  readonly class = input<ClassValue>('');

  private readonly parent = inject(ZardButtonGroupComponent, {
    optional: true,
    host: true,
  });

  protected readonly orientation = computed(() => {
    if (!this.parent || typeof this.zOrientation() === 'string') {
      return this.zOrientation();
    }

    return this.parent.zOrientation() === 'vertical' ? 'horizontal' : 'vertical';
  });

  protected readonly classes = computed(() =>
    mergeClasses(
      buttonGroupSeparatorVariants({
        zOrientation: this.orientation(),
      }),
      this.class(),
    ),
  );
}

@Directive({
  selector: '[z-button-group-text]',
  host: {
    'data-slot': 'button-group-text',
    '[class]': 'classes()',
  },
  exportAs: 'zButtonGroupText',
})
export class ZardButtonGroupTextDirective {
  readonly class = input<ClassValue>('');

  protected readonly classes = computed(() => mergeClasses(buttonGroupTextVariants(), this.class()));
}
