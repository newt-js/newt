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
import { UiSeparator }                  from '../separator/separator'
import type { UiSeparatorVariants }     from '../separator/separator.variants'
import type { UiButtonGroupVariants }   from './button-group.variants'
import { buttonGroupSeparatorVariants } from './button-group.variants'
import { buttonGroupTextVariants }      from './button-group.variants'
import { buttonGroupVariants }          from './button-group.variants'

@Component({
  selector: 'ui-button-group',
  template: `
    <ng-content />
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    role: 'group',
    'data-slot': 'button-group',
    '[class]': 'classes()',
    '[attr.data-orientation]': 'orientation()',
    '[attr.aria-orientation]': 'orientation()',
  },
  exportAs: 'uiButtonGroup',
})
export class UiButtonGroup {
  readonly orientation = input<Required<UiButtonGroupVariants>['orientation']>('horizontal')
  readonly class = input<ClassValue>('')

  protected readonly classes = computed(() =>
    mergeClasses(
      buttonGroupVariants({
        orientation: this.orientation(),
      }),
      this.class(),
    ),
  )
}

@Component({
  selector: 'ui-button-group-separator',
  imports: [UiSeparator],
  template: `
    <ui-separator [class]="classes()" aria-hidden="true" [orientation]="resolvedOrientation()" />
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    class: 'contents',
    'data-slot': 'button-group-separator',
  },
  exportAs: 'uiButtonGroupSeparator',
})
export class UiButtonGroupSeparator {
  readonly orientation = input<UiSeparatorVariants['orientation']>(null)
  readonly class = input<ClassValue>('')

  private readonly parent = inject(UiButtonGroup, {
    optional: true,
    host: true,
  })

  protected readonly resolvedOrientation = computed(() => {
    if (!this.parent || typeof this.orientation() === 'string') {
      return this.orientation()
    }

    return this.parent.orientation() === 'vertical' ? 'horizontal' : 'vertical'
  })

  protected readonly classes = computed(() =>
    mergeClasses(
      buttonGroupSeparatorVariants({
        orientation: this.resolvedOrientation(),
      }),
      this.class(),
    ),
  )
}

@Directive({
  selector: '[ui-button-group-text]',
  host: {
    'data-slot': 'button-group-text',
    '[class]': 'classes()',
  },
  exportAs: 'uiButtonGroupText',
})
export class UiButtonGroupText {
  readonly class = input<ClassValue>('')

  protected readonly classes = computed(() => mergeClasses(buttonGroupTextVariants(), this.class()))
}
