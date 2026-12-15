import { ChangeDetectionStrategy }      from '@angular/core'
import { Component }                    from '@angular/core'
import { ViewEncapsulation }            from '@angular/core'
import { computed }                     from '@angular/core'
import { input }                        from '@angular/core'
import { NgIcon }                       from '@ng-icons/core'
import { provideIcons }                 from '@ng-icons/core'
import { lucideSettings2 }              from '@ng-icons/lucide'
import type { AngularTable }            from '@tanstack/angular-table'
import type { RowData }                 from '@tanstack/angular-table'
import type { TableFeatures }           from '@tanstack/angular-table'
import type { ClassValue }              from 'clsx'
// --------------------------------------------------------
import { mergeClasses }                 from '../../utils/merge-classes'
import { UiButton }                     from '../button/button'
import { UiDropdownImports }            from '../dropdown/dropdown.imports'
import { toDataTableInstance }          from './data-table'
import { dataTableViewOptionsVariants } from './data-table.variants'

/** A "View" dropdown that toggles the visibility of the hideable data columns. */
@Component({
  selector: 'ui-data-table-view-options',
  imports: [UiButton, UiDropdownImports, NgIcon],
  template: `
    <button type="button" ui-button variant="outline" size="sm" [class]="classes()" ui-dropdown [dropdownMenu]="menu">
      <ng-icon name="lucideSettings2" aria-hidden="true" />
      {{ label() }}
    </button>

    <ui-dropdown-menu-content #menu="uiDropdownMenuContent" align="end" class="w-40">
      <ui-dropdown-menu-label>Toggle columns</ui-dropdown-menu-label>
      <ui-dropdown-menu-separator />
      @for (column of columns(); track column.id) {
        <ui-dropdown-menu-checkbox-item
          class="capitalize"
          [checked]="column.getIsVisible()"
          (checkedChange)="column.toggleVisibility($event)"
        >
          {{ column.id }}
        </ui-dropdown-menu-checkbox-item>
      }
    </ui-dropdown-menu-content>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  viewProviders: [provideIcons({ lucideSettings2 })],
  host: {
    'data-slot': 'data-table-view-options',
    class: 'contents',
  },
  exportAs: 'uiDataTableViewOptions',
})
export class UiDataTableViewOptions<TFeatures extends TableFeatures, TData extends RowData> {
  readonly table = input.required<AngularTable<TFeatures, TData>>()
  readonly label = input<string>('View')
  readonly class = input<ClassValue>('')

  protected readonly instance = computed(() => toDataTableInstance(this.table()))

  protected readonly classes = computed(() => mergeClasses(dataTableViewOptionsVariants(), this.class()))

  protected readonly columns = computed(() =>
    this.instance()
      .getAllColumns()
      .filter(column => typeof column.accessorFn !== 'undefined' && column.getCanHide()),
  )
}
