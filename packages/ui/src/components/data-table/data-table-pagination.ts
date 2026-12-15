import { ChangeDetectionStrategy }     from '@angular/core'
import { Component }                   from '@angular/core'
import { ViewEncapsulation }           from '@angular/core'
import { computed }                    from '@angular/core'
import { input }                       from '@angular/core'
import { NgIcon }                      from '@ng-icons/core'
import { provideIcons }                from '@ng-icons/core'
import { lucideChevronLeft }           from '@ng-icons/lucide'
import { lucideChevronRight }          from '@ng-icons/lucide'
import { lucideChevronsLeft }          from '@ng-icons/lucide'
import { lucideChevronsRight }         from '@ng-icons/lucide'
import type { AngularTable }           from '@tanstack/angular-table'
import type { RowData }                from '@tanstack/angular-table'
import type { TableFeatures }          from '@tanstack/angular-table'
import type { ClassValue }             from 'clsx'
// --------------------------------------------------------
import { mergeClasses }                from '../../utils/merge-classes'
import { UiButton }                    from '../button/button'
import { UiSelectImports }             from '../select/select.imports'
import { toDataTableInstance }         from './data-table'
import { dataTablePaginationVariants } from './data-table.variants'

/** Selection count, rows-per-page select, page indicator and first/previous/next/last buttons. */
@Component({
  selector: 'ui-data-table-pagination',
  imports: [UiButton, UiSelectImports, NgIcon],
  template: `
    <div class="cn-data-table-pagination-content flex items-center justify-between">
      <div class="text-muted-foreground cn-data-table-pagination-summary min-w-0 flex-1 truncate">
        @if (hasSelection()) {
          {{ selectedCount() }} of {{ filteredCount() }} row(s) selected.
        }
      </div>
      <div class="cn-data-table-pagination-controls flex items-center">
        <div class="flex items-center gap-2">
          <p class="cn-data-table-pagination-label hidden whitespace-nowrap @xl:block">Rows per page</p>
          <ui-select class="w-20" [value]="pageSize()" (selectionChange)="setPageSize($event)">
            @for (size of pageSizeOptions(); track size) {
              <ui-select-item [value]="size.toString()">{{ size }}</ui-select-item>
            }
          </ui-select>
        </div>
        <div class="cn-data-table-pagination-label flex w-25 items-center justify-center whitespace-nowrap">
          Page {{ pageIndex() + 1 }} of {{ pageCount() }}
        </div>
        <div class="flex items-center gap-2">
          <button
            type="button"
            ui-button
            variant="outline"
            size="icon"
            class="cn-data-table-pagination-button hidden @2xl:flex"
            [disabled]="!canPrevious()"
            (click)="instance().firstPage()"
          >
            <span class="sr-only">Go to first page</span>
            <ng-icon name="lucideChevronsLeft" class="rtl:rotate-180" aria-hidden="true" />
          </button>
          <button
            type="button"
            ui-button
            variant="outline"
            size="icon"
            class="cn-data-table-pagination-button"
            [disabled]="!canPrevious()"
            (click)="instance().previousPage()"
          >
            <span class="sr-only">Go to previous page</span>
            <ng-icon name="lucideChevronLeft" class="rtl:rotate-180" aria-hidden="true" />
          </button>
          <button
            type="button"
            ui-button
            variant="outline"
            size="icon"
            class="cn-data-table-pagination-button"
            [disabled]="!canNext()"
            (click)="instance().nextPage()"
          >
            <span class="sr-only">Go to next page</span>
            <ng-icon name="lucideChevronRight" class="rtl:rotate-180" aria-hidden="true" />
          </button>
          <button
            type="button"
            ui-button
            variant="outline"
            size="icon"
            class="cn-data-table-pagination-button hidden @2xl:flex"
            [disabled]="!canNext()"
            (click)="instance().lastPage()"
          >
            <span class="sr-only">Go to last page</span>
            <ng-icon name="lucideChevronsRight" class="rtl:rotate-180" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  viewProviders: [provideIcons({ lucideChevronLeft, lucideChevronRight, lucideChevronsLeft, lucideChevronsRight })],
  host: {
    'data-slot': 'data-table-pagination',
    '[class]': 'classes()',
  },
  exportAs: 'uiDataTablePagination',
})
export class UiDataTablePagination<TFeatures extends TableFeatures, TData extends RowData> {
  readonly table = input.required<AngularTable<TFeatures, TData>>()
  readonly pageSizeOptions = input<number[]>([10, 20, 25, 30, 40, 50])
  readonly class = input<ClassValue>('')

  protected readonly instance = computed(() => toDataTableInstance(this.table()))

  protected readonly classes = computed(() => mergeClasses(dataTablePaginationVariants(), this.class()))

  private readonly pagination = computed(() => this.instance().atoms.pagination.get())
  protected readonly pageIndex = computed(() => this.pagination().pageIndex)
  protected readonly pageSize = computed(() => this.pagination().pageSize.toString())
  protected readonly pageCount = computed(() => Math.max(this.instance().getPageCount(), 1))
  protected readonly canPrevious = computed(() => this.instance().getCanPreviousPage())
  protected readonly canNext = computed(() => this.instance().getCanNextPage())

  protected readonly hasSelection = computed(() => typeof this.instance().getFilteredSelectedRowModel === 'function')
  protected readonly selectedCount = computed(() => this.instance().getFilteredSelectedRowModel().rows.length)
  protected readonly filteredCount = computed(() => {
    const table = this.instance()
    // getFilteredRowModel comes with columnFilteringFeature; without it nothing is filtered out.
    const rows =
      typeof table.getFilteredRowModel === 'function' ? table.getFilteredRowModel() : table.getCoreRowModel()

    return rows.rows.length
  })

  protected setPageSize(value: string | string[]): void {
    this.instance().setPageSize(Number(value))
  }
}
