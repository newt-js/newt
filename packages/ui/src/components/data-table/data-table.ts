import { NgTemplateOutlet }              from '@angular/common'
import { ChangeDetectionStrategy }       from '@angular/core'
import { Component }                     from '@angular/core'
import type { TemplateRef }              from '@angular/core'
import { ViewEncapsulation }             from '@angular/core'
import { booleanAttribute }              from '@angular/core'
import { computed }                      from '@angular/core'
import { input }                         from '@angular/core'
import type { AngularTable }             from '@tanstack/angular-table'
import type { Cell }                     from '@tanstack/angular-table'
import type { Column }                   from '@tanstack/angular-table'
import { FlexRender }                    from '@tanstack/angular-table'
import type { Header }                   from '@tanstack/angular-table'
import type { Row }                      from '@tanstack/angular-table'
import type { RowData }                  from '@tanstack/angular-table'
import type { TableFeatures }            from '@tanstack/angular-table'
import type { ClassValue }               from 'clsx'
// --------------------------------------------------------
import { mergeClasses }                  from '../../utils/merge-classes'
import { UiTableImports }                from '../table/table.imports'
import { dataTableBodyVariants }         from './data-table.variants'
import { dataTableCellVariants }         from './data-table.variants'
import { dataTableEmptyVariants }        from './data-table.variants'
import { dataTableHeadVariants }         from './data-table.variants'
import { dataTableResizeHandleVariants } from './data-table.variants'
import { dataTableVariants }             from './data-table.variants'

/**
 * A TanStack table instance as the data-table pieces accept it.
 *
 * The features stay open (`any`) on purpose: each piece only calls the APIs of
 * the features it needs, and checks for them at run time, so one table built
 * with `injectTable` works with all of them whatever features it declares.
 */
export type UiDataTableFeatures = any

export type UiDataTableInstance<TData extends RowData = any> = AngularTable<UiDataTableFeatures, TData>

/**
 * Column meta `ui-data-table` reads. Declare it on the features to type it:
 * `tableFeatures({ …, columnMeta: {} as UiDataTableColumnMeta })`.
 */
export interface UiDataTableColumnMeta {
  /** Classes for the column's `th`, such as `text-end`. */
  headerClass?: ClassValue
  /** Classes for each of the column's `td`. */
  cellClass?: ClassValue
}

/** Context of the `[expandedRow]` template: the row being expanded. */
export interface UiDataTableExpandedRowContext<TFeatures extends TableFeatures, TData extends RowData> {
  $implicit: Row<TFeatures, TData>
}

type AnyRow = Row<UiDataTableFeatures, any>
type AnyColumn = Column<UiDataTableFeatures, any, unknown>
type AnyHeader = Header<UiDataTableFeatures, any, unknown>
type AnyCell = Cell<UiDataTableFeatures, any, unknown>

/**
 * Views a typed table as the open {@link UiDataTableInstance}. The pieces stay generic on their
 * `[table]` input so the consumer's table keeps its types; inside, only feature-checked calls happen.
 */
export function toDataTableInstance<TFeatures extends TableFeatures, TData extends RowData>(
  table: AngularTable<TFeatures, TData>,
): UiDataTableInstance {
  return table as unknown as UiDataTableInstance
}

@Component({
  selector: 'ui-data-table',
  imports: [FlexRender, NgTemplateOutlet, UiTableImports],
  template: `
    <div data-slot="data-table-container" class="relative w-full overflow-x-auto">
      <table
        ui-table
        [class]="tableClasses()"
        [style.width.px]="sized() ? instance().getTotalSize() : null"
        [attr.aria-busy]="loading() || null"
      >
        <thead ui-table-header>
          @for (headerGroup of instance().getHeaderGroups(); track headerGroup.id) {
            <tr ui-table-row>
              @for (header of headerGroup.headers; track header.id) {
                <th
                  ui-table-head
                  scope="col"
                  [attr.colspan]="header.colSpan > 1 ? header.colSpan : null"
                  [attr.data-pinned]="pinned(header.column) || null"
                  [class]="headClasses(header)"
                  [style]="columnStyles(header.column, header)"
                >
                  @if (!header.isPlaceholder) {
                    <ng-container *flexRenderHeader="header; let value">{{ value }}</ng-container>
                  }
                  @if (canResize(header)) {
                    <div
                      role="separator"
                      aria-orientation="vertical"
                      [attr.aria-label]="'Resize ' + header.column.id"
                      [attr.data-resizing]="header.column.getIsResizing() || null"
                      [class]="resizeHandleClasses()"
                      (mousedown)="resize(header, $event)"
                      (touchstart)="resize(header, $event)"
                      (dblclick)="header.column.resetSize()"
                    ></div>
                  }
                </th>
              }
            </tr>
          }
        </thead>
        <tbody ui-table-body [class]="bodyClasses()">
          @for (row of instance().getRowModel().rows; track row.id) {
            <tr
              ui-table-row
              class="group/row"
              [attr.data-state]="isSelected(row) ? 'selected' : null"
              [attr.data-expanded]="isExpanded(row) || null"
            >
              @for (cell of cells(row); track cell.id) {
                <td
                  ui-table-cell
                  [attr.data-pinned]="pinned(cell.column) || null"
                  [class]="cellClasses(cell)"
                  [style]="columnStyles(cell.column, cell.column)"
                >
                  <ng-container *flexRenderCell="cell; let value">{{ value }}</ng-container>
                </td>
              }
            </tr>
            @if (expandedRow() && isExpanded(row)) {
              <tr ui-table-row data-slot="data-table-expanded-row" class="hover:bg-transparent">
                <td ui-table-cell [attr.colspan]="columnCount()" class="p-0">
                  <ng-container *ngTemplateOutlet="expandedRow()!; context: expandedContext(row)" />
                </td>
              </tr>
            }
          } @empty {
            <tr ui-table-row>
              <td ui-table-cell [attr.colspan]="columnCount()" [class]="emptyClasses()">
                {{ loading() ? loadingText() : emptyText() }}
              </td>
            </tr>
          }
        </tbody>
      </table>
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    'data-slot': 'data-table',
    '[class]': 'classes()',
  },
  exportAs: 'uiDataTable',
})
export class UiDataTable<TFeatures extends TableFeatures, TData extends RowData> {
  readonly table = input.required<AngularTable<TFeatures, TData>>()
  /** Rendered in a full-width row under each expanded row (rowExpandingFeature). */
  readonly expandedRow = input<TemplateRef<UiDataTableExpandedRowContext<TFeatures, TData>>>()
  /** Dims the rows and sets `aria-busy` while data loads, such as between server-side pages. */
  readonly loading = input(false, { transform: booleanAttribute })
  readonly emptyText = input<string>('No results.')
  readonly loadingText = input<string>('Loading...')
  readonly tableClass = input<ClassValue>('')
  readonly class = input<ClassValue>('')

  protected readonly instance = computed(() => toDataTableInstance(this.table()))

  /** Column sizes apply once the table has columnSizingFeature; without it the browser lays columns out. */
  protected readonly sized = computed(() => typeof this.instance().getTotalSize === 'function')

  protected readonly classes = computed(() => mergeClasses(dataTableVariants(), this.class()))
  protected readonly tableClasses = computed(() => mergeClasses(this.sized() && 'table-fixed', this.tableClass()))
  protected readonly bodyClasses = computed(() => mergeClasses(dataTableBodyVariants({ loading: this.loading() })))
  protected readonly emptyClasses = computed(() => mergeClasses(dataTableEmptyVariants()))
  protected readonly resizeHandleClasses = computed(() => mergeClasses(dataTableResizeHandleVariants()))

  protected readonly columnCount = computed(() => {
    const table = this.instance()
    // getVisibleLeafColumns comes with columnVisibilityFeature; without it every column shows.
    const leafColumns =
      typeof table.getVisibleLeafColumns === 'function' ? table.getVisibleLeafColumns() : table.getAllLeafColumns()

    return leafColumns.length || 1
  })

  /** The row's visible cells, or all of them when the table has no columnVisibilityFeature. */
  protected cells(row: AnyRow): AnyCell[] {
    return typeof row.getVisibleCells === 'function' ? row.getVisibleCells() : row.getAllCells()
  }

  protected isSelected(row: AnyRow): boolean {
    return typeof row.getIsSelected === 'function' && row.getIsSelected()
  }

  protected isExpanded(row: AnyRow): boolean {
    return typeof row.getIsExpanded === 'function' && row.getIsExpanded()
  }

  protected expandedContext(row: AnyRow): UiDataTableExpandedRowContext<TFeatures, TData> {
    return { $implicit: row as unknown as Row<TFeatures, TData> }
  }

  protected pinned(column: AnyColumn): false | 'start' | 'end' {
    return typeof column.getIsPinned === 'function' ? column.getIsPinned() : false
  }

  protected canResize(header: AnyHeader): boolean {
    return typeof header.column.getCanResize === 'function' && header.column.getCanResize()
  }

  protected resize(header: AnyHeader, event: Event): void {
    header.getResizeHandler()(event)
  }

  protected headClasses(header: AnyHeader): string {
    return mergeClasses(
      dataTableHeadVariants({ pinned: this.pinned(header.column) || 'none', edge: this.pinnedEdge(header.column) }),
      this.meta(header.column)?.headerClass,
    )
  }

  protected cellClasses(cell: AnyCell): string {
    return mergeClasses(
      dataTableCellVariants({ pinned: this.pinned(cell.column) || 'none', edge: this.pinnedEdge(cell.column) }),
      this.meta(cell.column)?.cellClass,
    )
  }

  /** Width from columnSizingFeature, and the sticky offset of a pinned column, in logical (RTL-aware) properties. */
  /** `sizable` is the header or the column whose size is the width: it has `getSize` only with columnSizingFeature. */
  protected columnStyles(column: AnyColumn, sizable: { getSize(): number }): Record<string, string> | null {
    const styles: Record<string, string> = {}

    if (this.sized()) {
      styles['width'] = `${sizable.getSize()}px`
    }

    // The offset of a pinned column is the width of the pinned columns before it, which only
    // columnSizingFeature knows. Without it every pinned column sits at the edge: pin one per side.
    const pinned = this.pinned(column)
    if (pinned === 'start') {
      styles['inset-inline-start'] = `${this.sized() ? column.getStart('start') : 0}px`
    } else if (pinned === 'end') {
      styles['inset-inline-end'] = `${this.sized() ? column.getAfter('end') : 0}px`
    }

    return Object.keys(styles).length ? styles : null
  }

  /** Marks the pinned column that borders the scrolling ones, which draws the divider. */
  private pinnedEdge(column: AnyColumn): boolean {
    const pinned = this.pinned(column)
    if (pinned === 'start') {
      return column.getPinnedIndex() === this.instance().getStartVisibleLeafColumns().length - 1
    }

    return pinned === 'end' && column.getPinnedIndex() === 0
  }

  private meta(column: AnyColumn): UiDataTableColumnMeta | undefined {
    return column.columnDef.meta as UiDataTableColumnMeta | undefined
  }
}
