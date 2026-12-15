import { ChangeDetectionStrategy } from '@angular/core'
import { Component }               from '@angular/core'
import { ViewEncapsulation }       from '@angular/core'
import { computed }                from '@angular/core'
import { input }                   from '@angular/core'
import type { ClassValue }         from 'clsx'
// --------------------------------------------------------
import { mergeClasses }            from '../../utils/merge-classes'
import { selectGroupVariants }     from './select.variants'
import { selectLabelVariants }     from './select.variants'
import { selectSeparatorVariants } from './select.variants'

@Component({
  selector: 'ui-select-group, [ui-select-group]',
  template: '<ng-content />',
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    'data-slot': 'select-group',
    role: 'group',
    '[class]': 'classes()',
  },
  exportAs: 'uiSelectGroup',
})
export class UiSelectGroup {
  readonly class = input<ClassValue>('')

  protected readonly classes = computed(() => mergeClasses(selectGroupVariants(), this.class()))
}

@Component({
  selector: 'ui-select-label, [ui-select-label]',
  template: '<ng-content />',
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    'data-slot': 'select-label',
    '[class]': 'classes()',
  },
  exportAs: 'uiSelectLabel',
})
export class UiSelectLabel {
  readonly class = input<ClassValue>('')

  protected readonly classes = computed(() => mergeClasses(selectLabelVariants(), this.class()))
}

@Component({
  selector: 'ui-select-separator, [ui-select-separator]',
  template: '',
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    'data-slot': 'select-separator',
    role: 'separator',
    '[class]': 'classes()',
  },
  exportAs: 'uiSelectSeparator',
})
export class UiSelectSeparator {
  readonly class = input<ClassValue>('')

  protected readonly classes = computed(() => mergeClasses(selectSeparatorVariants(), this.class()))
}
