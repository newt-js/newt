import { ChangeDetectionStrategy } from '@angular/core'
import { Component }               from '@angular/core'
import { ViewEncapsulation }       from '@angular/core'
import { computed }                from '@angular/core'
import { contentChild }            from '@angular/core'
import { contentChildren }         from '@angular/core'
import { input }                   from '@angular/core'
import type { ClassValue }         from 'clsx'
// --------------------------------------------------------
import { mergeClasses }            from '../../utils/merge-classes'
import { UiComboboxItem }          from './combobox-item'
import { comboboxGroupVariants }   from './combobox.variants'
import { comboboxLabelVariants }   from './combobox.variants'

let nextComboboxLabelId = 0

@Component({
  selector: 'ui-combobox-label, [ui-combobox-label]',
  template: '<ng-content />',
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    'data-slot': 'combobox-label',
    '[class]': 'classes()',
    '[id]': 'id',
  },
  exportAs: 'uiComboboxLabel',
})
export class UiComboboxLabel {
  readonly class = input<ClassValue>('')

  readonly id = `ui-combobox-label-${nextComboboxLabelId++}`

  protected readonly classes = computed(() => mergeClasses(comboboxLabelVariants(), this.class()))
}

@Component({
  selector: 'ui-combobox-group, [ui-combobox-group]',
  template: '<ng-content />',
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    role: 'group',
    'data-slot': 'combobox-group',
    '[attr.aria-labelledby]': 'label()?.id ?? null',
    '[attr.hidden]': 'isHidden() ? "" : null',
    '[class]': 'classes()',
  },
  exportAs: 'uiComboboxGroup',
})
export class UiComboboxGroup {
  readonly class = input<ClassValue>('')

  protected readonly label = contentChild(UiComboboxLabel, { descendants: true })
  protected readonly items = contentChildren(UiComboboxItem, { descendants: true })

  protected readonly isHidden = computed(() => {
    const items = this.items()
    return items.length > 0 && items.every(item => item.isHidden())
  })

  protected readonly classes = computed(() => mergeClasses(comboboxGroupVariants(), this.class()))
}
