import { ChangeDetectionStrategy } from '@angular/core'
import { Component }               from '@angular/core'
import { ViewEncapsulation }       from '@angular/core'
import { computed }                from '@angular/core'
import { input }                   from '@angular/core'
import type { ClassValue }         from 'clsx'
// --------------------------------------------------------
import { mergeClasses }            from '../../utils/merge-classes'
import type { UiTableSize }        from './table.variants'
import type { UiTableVariant }     from './table.variants'
import { tableBodyVariants }       from './table.variants'
import { tableCaptionVariants }    from './table.variants'
import { tableCellVariants }       from './table.variants'
import { tableFooterVariants }     from './table.variants'
import { tableHeadVariants }       from './table.variants'
import { tableHeaderVariants }     from './table.variants'
import { tableRowVariants }        from './table.variants'
import { tableVariants }           from './table.variants'

@Component({
  selector: 'table[ui-table]',
  template: `
    <ng-content />
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    'data-slot': 'table',
    '[class]': 'classes()',
  },
  exportAs: 'uiTable',
})
export class UiTable {
  readonly variant = input<UiTableVariant>('default')
  readonly size = input<UiTableSize>('default')
  readonly class = input<ClassValue>('')

  protected readonly classes = computed(() =>
    mergeClasses(
      tableVariants({
        variant: this.variant(),
        size: this.size(),
      }),
      this.class(),
    ),
  )
}

@Component({
  selector: 'thead[ui-table-header]',
  template: `
    <ng-content />
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    'data-slot': 'table-header',
    '[class]': 'classes()',
  },
  exportAs: 'uiTableHeader',
})
export class UiTableHeader {
  readonly class = input<ClassValue>('')

  protected readonly classes = computed(() => mergeClasses(tableHeaderVariants(), this.class()))
}

@Component({
  selector: 'tbody[ui-table-body]',
  template: `
    <ng-content />
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    'data-slot': 'table-body',
    '[class]': 'classes()',
  },
  exportAs: 'uiTableBody',
})
export class UiTableBody {
  readonly class = input<ClassValue>('')

  protected readonly classes = computed(() => mergeClasses(tableBodyVariants(), this.class()))
}

@Component({
  selector: 'tr[ui-table-row]',
  template: `
    <ng-content />
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    'data-slot': 'table-row',
    '[class]': 'classes()',
  },
  exportAs: 'uiTableRow',
})
export class UiTableRow {
  readonly class = input<ClassValue>('')

  protected readonly classes = computed(() => mergeClasses(tableRowVariants(), this.class()))
}

@Component({
  selector: 'th[ui-table-head]',
  template: `
    <ng-content />
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    'data-slot': 'table-head',
    '[class]': 'classes()',
  },
  exportAs: 'uiTableHead',
})
export class UiTableHead {
  readonly class = input<ClassValue>('')

  protected readonly classes = computed(() => mergeClasses(tableHeadVariants(), this.class()))
}

@Component({
  selector: 'td[ui-table-cell]',
  template: `
    <ng-content />
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    'data-slot': 'table-cell',
    '[class]': 'classes()',
  },
  exportAs: 'uiTableCell',
})
export class UiTableCell {
  readonly class = input<ClassValue>('')

  protected readonly classes = computed(() => mergeClasses(tableCellVariants(), this.class()))
}

@Component({
  selector: 'caption[ui-table-caption]',
  template: `
    <ng-content />
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    'data-slot': 'table-caption',
    '[class]': 'classes()',
  },
  exportAs: 'uiTableCaption',
})
export class UiTableCaption {
  readonly class = input<ClassValue>('')

  protected readonly classes = computed(() => mergeClasses(tableCaptionVariants(), this.class()))
}

@Component({
  selector: 'tfoot[ui-table-footer]',
  template: `
    <ng-content />
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    'data-slot': 'table-footer',
    '[class]': 'classes()',
  },
  exportAs: 'uiTableFooter',
})
export class UiTableFooter {
  readonly class = input<ClassValue>('')

  protected readonly classes = computed(() => mergeClasses(tableFooterVariants(), this.class()))
}
