import { ChangeDetectionStrategy } from '@angular/core'
import { Component }               from '@angular/core'
import { ViewEncapsulation }       from '@angular/core'
import { computed }                from '@angular/core'
import { input }                   from '@angular/core'
import { mergeClasses }            from '@newt-js/ui/core'
import type { ClassValue }         from 'clsx'
// --------------------------------------------------------
import { aspectRatioVariants }     from './aspect-ratio.variants'

@Component({
  selector: 'ui-aspect-ratio, [ui-aspect-ratio]',
  template: `
    <ng-content />
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    'data-slot': 'aspect-ratio',
    '[style.aspectRatio]': 'ratio()',
    '[class]': 'classes()',
  },
  exportAs: 'uiAspectRatio',
})
export class UiAspectRatio {
  readonly ratio = input<number | string>(1)
  readonly class = input<ClassValue>('')

  protected readonly classes = computed(() => mergeClasses(aspectRatioVariants(), this.class()))
}
