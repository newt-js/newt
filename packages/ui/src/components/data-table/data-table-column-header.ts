import { ChangeDetectionStrategy }       from '@angular/core'
import { Component }                     from '@angular/core'
import { ViewEncapsulation }             from '@angular/core'
import { computed }                      from '@angular/core'
import { input }                         from '@angular/core'
import { NgIcon }                        from '@ng-icons/core'
import { provideIcons }                  from '@ng-icons/core'
import { lucideArrowDown }               from '@ng-icons/lucide'
import { lucideArrowUp }                 from '@ng-icons/lucide'
import { lucideChevronsUpDown }          from '@ng-icons/lucide'
import { lucideEyeOff }                  from '@ng-icons/lucide'
import { lucidePin }                     from '@ng-icons/lucide'
import { lucidePinOff }                  from '@ng-icons/lucide'
import type { RowData }                  from '@tanstack/angular-table'
import { injectTableHeaderContext }      from '@tanstack/angular-table'
import type { ClassValue }               from 'clsx'
// --------------------------------------------------------
import { mergeClasses }                  from '../../utils/merge-classes'
import { UiButton }                      from '../button/button'
import { UiDropdownImports }             from '../dropdown/dropdown.imports'
import type { UiDataTableFeatures }      from './data-table'
import { dataTableColumnHeaderVariants } from './data-table.variants'

/**
 * A sortable, pinnable, hideable column header — each action shows when the table has its
 * feature. Render it from a column definition, where TanStack hands it the header through DI:
 *
 * `header: () => flexRenderComponent(UiDataTableColumnHeader, { inputs: { title: 'Email' } })`
 */
@Component({
  selector: 'ui-data-table-column-header',
  imports: [UiButton, UiDropdownImports, NgIcon],
  template: `
    @if (canSort() || canPin()) {
      <button
        type="button"
        ui-button
        variant="ghost"
        size="sm"
        class="data-[state=open]:bg-accent cn-data-table-column-header-trigger"
        ui-dropdown
        [dropdownMenu]="menu"
      >
        <span>{{ title() }}</span>
        @if (pinned()) {
          <ng-icon name="lucidePin" aria-hidden="true" />
        }
        @switch (sorted()) {
          @case ('desc') {
            <ng-icon name="lucideArrowDown" aria-hidden="true" />
          }
          @case ('asc') {
            <ng-icon name="lucideArrowUp" aria-hidden="true" />
          }
          @default {
            @if (canSort()) {
              <ng-icon name="lucideChevronsUpDown" aria-hidden="true" />
            }
          }
        }
      </button>

      <ui-dropdown-menu-content #menu="uiDropdownMenuContent" align="start">
        @if (canSort()) {
          <ui-dropdown-menu-item (click)="sort(false)">
            <ng-icon name="lucideArrowUp" aria-hidden="true" />
            Asc
          </ui-dropdown-menu-item>
          <ui-dropdown-menu-item (click)="sort(true)">
            <ng-icon name="lucideArrowDown" aria-hidden="true" />
            Desc
          </ui-dropdown-menu-item>
        }
        @if (canPin()) {
          @if (canSort()) {
            <ui-dropdown-menu-separator />
          }
          @if (pinned() !== 'start') {
            <ui-dropdown-menu-item (click)="pin('start')">
              <ng-icon name="lucidePin" aria-hidden="true" />
              Pin to start
            </ui-dropdown-menu-item>
          }
          @if (pinned() !== 'end') {
            <ui-dropdown-menu-item (click)="pin('end')">
              <ng-icon name="lucidePin" aria-hidden="true" />
              Pin to end
            </ui-dropdown-menu-item>
          }
          @if (pinned()) {
            <ui-dropdown-menu-item (click)="pin(false)">
              <ng-icon name="lucidePinOff" aria-hidden="true" />
              Unpin
            </ui-dropdown-menu-item>
          }
        }
        @if (canHide()) {
          <ui-dropdown-menu-separator />
          <ui-dropdown-menu-item (click)="hide()">
            <ng-icon name="lucideEyeOff" aria-hidden="true" />
            Hide
          </ui-dropdown-menu-item>
        }
      </ui-dropdown-menu-content>
    } @else {
      <span>{{ title() }}</span>
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  viewProviders: [
    provideIcons({ lucideArrowDown, lucideArrowUp, lucideChevronsUpDown, lucideEyeOff, lucidePin, lucidePinOff }),
  ],
  host: {
    // The title input is content, not the host's tooltip.
    '[attr.title]': 'null',
    'data-slot': 'data-table-column-header',
    '[class]': 'classes()',
  },
  exportAs: 'uiDataTableColumnHeader',
})
export class UiDataTableColumnHeader {
  readonly title = input.required<string>()
  readonly class = input<ClassValue>('')

  private readonly header = injectTableHeaderContext<UiDataTableFeatures, RowData, unknown>()
  private readonly column = computed(() => this.header().column)

  protected readonly classes = computed(() => mergeClasses(dataTableColumnHeaderVariants(), this.class()))
  protected readonly canSort = computed(
    () => typeof this.column().getCanSort === 'function' && this.column().getCanSort(),
  )

  protected readonly canHide = computed(
    () => typeof this.column().getCanHide === 'function' && this.column().getCanHide(),
  )

  protected readonly canPin = computed(
    () => typeof this.column().getCanPin === 'function' && this.column().getCanPin(),
  )

  protected readonly sorted = computed<false | 'asc' | 'desc'>(() =>
    typeof this.column().getIsSorted === 'function' ? this.column().getIsSorted() : false,
  )

  protected readonly pinned = computed<false | 'start' | 'end'>(() =>
    typeof this.column().getIsPinned === 'function' ? this.column().getIsPinned() : false,
  )

  protected sort(desc: boolean): void {
    this.column().toggleSorting(desc)
  }

  protected pin(position: false | 'start' | 'end'): void {
    this.column().pin(position)
  }

  protected hide(): void {
    this.column().toggleVisibility(false)
  }
}
