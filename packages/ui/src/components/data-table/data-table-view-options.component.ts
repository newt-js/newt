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
import { ZardButtonComponent }          from '../button/button.component'
import { ZardDropdownImports }          from '../dropdown/dropdown.imports'
import { toDataTableInstance }          from './data-table.component'
import { dataTableViewOptionsVariants } from './data-table.variants'

/** A "View" dropdown that toggles the visibility of the hideable data columns. */
@Component({
  selector: 'z-data-table-view-options',
  imports: [ZardButtonComponent, ZardDropdownImports, NgIcon],
  template: `
    <button type="button" z-button zType="outline" zSize="sm" [class]="classes()" z-dropdown [zDropdownMenu]="menu">
      <ng-icon name="lucideSettings2" aria-hidden="true" />
      {{ zLabel() }}
    </button>

    <z-dropdown-menu-content #menu="zDropdownMenuContent" zAlign="end" class="w-40">
      <z-dropdown-menu-label>Toggle columns</z-dropdown-menu-label>
      <z-dropdown-menu-separator />
      @for (column of columns(); track column.id) {
        <z-dropdown-menu-checkbox-item
          class="capitalize"
          [zChecked]="column.getIsVisible()"
          (zCheckedChange)="column.toggleVisibility($event)"
        >
          {{ column.id }}
        </z-dropdown-menu-checkbox-item>
      }
    </z-dropdown-menu-content>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  viewProviders: [provideIcons({ lucideSettings2 })],
  host: {
    'data-slot': 'data-table-view-options',
    class: 'contents',
  },
  exportAs: 'zDataTableViewOptions',
})
export class ZardDataTableViewOptionsComponent<TFeatures extends TableFeatures, TData extends RowData> {
  readonly zTable = input.required<AngularTable<TFeatures, TData>>();
  readonly zLabel = input<string>('View');
  readonly class = input<ClassValue>('');

  protected readonly table = computed(() => toDataTableInstance(this.zTable()));

  protected readonly classes = computed(() => mergeClasses(dataTableViewOptionsVariants(), this.class()));

  protected readonly columns = computed(() =>
    this.table()
      .getAllColumns()
      .filter(column => typeof column.accessorFn !== 'undefined' && column.getCanHide()),
  );
}
