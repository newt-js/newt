import { NgTemplateOutlet }           from '@angular/common'
import { ChangeDetectionStrategy }    from '@angular/core'
import { Component }                  from '@angular/core'
import type { TemplateRef }           from '@angular/core'
import { ViewEncapsulation }          from '@angular/core'
import { booleanAttribute }           from '@angular/core'
import { computed }                   from '@angular/core'
import { input }                      from '@angular/core'
import { model }                      from '@angular/core'
import { UiButton }                   from '@newt-js/ui/button'
import type { UiButtonSize }          from '@newt-js/ui/button'
import type { UiButtonVariant }       from '@newt-js/ui/button'
import { mergeClasses }               from '@newt-js/ui/core'
import { NgIcon }                     from '@ng-icons/core'
import { provideIcons }               from '@ng-icons/core'
import { lucideChevronLeft }          from '@ng-icons/lucide'
import { lucideChevronRight }         from '@ng-icons/lucide'
import { lucideEllipsis }             from '@ng-icons/lucide'
import type { ClassValue }            from 'clsx'
// --------------------------------------------------------
import { paginationContentVariants }  from './pagination.variants'
import { paginationEllipsisVariants } from './pagination.variants'
import { paginationNextVariants }     from './pagination.variants'
import { paginationPreviousVariants } from './pagination.variants'
import { paginationVariants }         from './pagination.variants'

type PaginationItemSizeType = Exclude<UiButtonSize, 'default' | 'xs' | 'sm' | 'lg'>
type PaginationNavSizeType = Exclude<UiButtonSize, 'icon' | 'icon-xs' | 'icon-sm' | 'icon-lg'>

@Component({
  selector: 'ul[ui-pagination-content]',
  template: `
    <ng-content />
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    'data-slot': 'pagination-content',
    '[class]': 'classes()',
  },
  exportAs: 'uiPaginationContent',
})
export class UiPaginationContent {
  readonly class = input<ClassValue>('')

  protected readonly classes = computed(() => mergeClasses(paginationContentVariants(), this.class()))
}

@Component({
  selector: 'li[ui-pagination-item]',
  template: `
    <ng-content />
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    'data-slot': 'pagination-item',
  },
  exportAs: 'uiPaginationItem',
})
export class UiPaginationItem {}

@Component({
  selector: 'button[ui-pagination-button], a[ui-pagination-button]',
  imports: [UiButton],
  template: `
    <ui-button
      [attr.data-active]="active() || null"
      [class]="class()"
      [disabled]="disabled()"
      [size]="size()"
      [variant]="variant()"
    >
      <ng-content />
    </ui-button>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    'data-slot': 'pagination-button',
    '[attr.disabled]': 'disabled() ? "" : null',
  },
  exportAs: 'uiPaginationButton',
})
export class UiPaginationButton {
  readonly class = input<ClassValue>('')
  readonly active = input(false, { transform: booleanAttribute })
  readonly disabled = input(false, { transform: booleanAttribute })
  readonly size = input<UiButtonSize>('icon')

  protected readonly variant = computed<UiButtonVariant>(() => (this.active() ? 'outline' : 'ghost'))
}

@Component({
  selector: 'ui-pagination-previous',
  imports: [UiPaginationButton, NgIcon],
  template: `
    <button
      type="button"
      ui-pagination-button
      [attr.disabled]="disabled() ? '' : null"
      [class]="classes()"
      [size]="size()"
      [disabled]="disabled()"
    >
      <span class="sr-only">{{ label() }}</span>
      <ng-icon name="lucideChevronLeft" aria-hidden="true" class="rtl:rotate-180" />
      <span class="hidden sm:block" aria-hidden="true">{{ text() }}</span>
    </button>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  viewProviders: [provideIcons({ lucideChevronLeft })],
  exportAs: 'uiPaginationPrevious',
})
export class UiPaginationPrevious {
  readonly class = input<ClassValue>('')
  readonly disabled = input(false, { transform: booleanAttribute })
  readonly size = input<PaginationNavSizeType>('default')
  /** Visible label. Also the accessible name once it differs from the English default. */
  readonly text = input('Previous')

  protected readonly classes = computed(() => mergeClasses(paginationPreviousVariants(), this.class()))
  protected readonly label = computed(() => (this.text() === 'Previous' ? 'To previous page' : this.text()))
}

@Component({
  selector: 'ui-pagination-next',
  imports: [UiPaginationButton, NgIcon],
  template: `
    <button
      type="button"
      ui-pagination-button
      [attr.disabled]="disabled() ? '' : null"
      [class]="classes()"
      [disabled]="disabled()"
      [size]="size()"
    >
      <span class="sr-only">{{ label() }}</span>
      <span class="hidden sm:block" aria-hidden="true">{{ text() }}</span>
      <ng-icon name="lucideChevronRight" aria-hidden="true" class="rtl:rotate-180" />
    </button>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  viewProviders: [provideIcons({ lucideChevronRight })],
  exportAs: 'uiPaginationNext',
})
export class UiPaginationNext {
  readonly class = input<ClassValue>('')
  readonly disabled = input(false, { transform: booleanAttribute })
  readonly size = input<PaginationNavSizeType>('default')
  /** Visible label. Also the accessible name once it differs from the English default. */
  readonly text = input('Next')

  protected readonly classes = computed(() => mergeClasses(paginationNextVariants(), this.class()))
  protected readonly label = computed(() => (this.text() === 'Next' ? 'To next page' : this.text()))
}

@Component({
  selector: 'ui-pagination-ellipsis',
  imports: [NgIcon],
  template: `
    <ng-icon name="lucideEllipsis" aria-hidden="true" />
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  viewProviders: [provideIcons({ lucideEllipsis })],
  host: {
    '[class]': 'classes()',
    'aria-hidden': 'true',
  },
  exportAs: 'uiPaginationEllipsis',
})
export class UiPaginationEllipsis {
  readonly class = input<ClassValue>('')

  protected readonly classes = computed(() => mergeClasses(paginationEllipsisVariants(), this.class()))
}

@Component({
  selector: 'ui-pagination',
  imports: [
    UiPaginationContent,
    UiPaginationItem,
    UiPaginationButton,
    UiPaginationPrevious,
    UiPaginationNext,
    NgTemplateOutlet,
  ],
  template: `
    @if (content()) {
      <ng-container *ngTemplateOutlet="content()" />
    } @else {
      <ul ui-pagination-content>
        @if (!simple()) {
          <li ui-pagination-item>
            @let pagePrevious = Math.max(1, clampedIndex() - 1);
            <ui-pagination-previous
              [size]="navSize()"
              [text]="previousText()"
              [disabled]="disabled() || clampedIndex() === 1"
              (click)="goToPage(pagePrevious)"
            />
          </li>
        }

        @for (page of pages(); track page) {
          <li ui-pagination-item>
            <button
              ui-pagination-button
              type="button"
              class="focus-visible:rounded-md"
              [attr.aria-current]="page === clampedIndex() ? 'page' : null"
              [attr.aria-disabled]="disabled() || null"
              [active]="page === clampedIndex()"
              [disabled]="disabled()"
              [size]="size()"
              (click)="goToPage(page)"
            >
              <span class="sr-only">{{ pages().length === page ? 'To last page, page' : 'To page' }}</span>
              {{ page }}
            </button>
          </li>
        }

        @if (!simple()) {
          <li ui-pagination-item>
            @let pageNext = Math.min(clampedIndex() + 1, total());
            <ui-pagination-next
              [size]="navSize()"
              [text]="nextText()"
              [disabled]="disabled() || clampedIndex() === total()"
              (click)="goToPage(pageNext)"
            />
          </li>
        }
      </ul>
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    role: 'group',
    'data-slot': 'pagination',
    '[attr.aria-label]': 'ariaLabel()',
    '[class]': 'classes()',
  },
  exportAs: 'uiPagination',
})
export class UiPagination {
  readonly ariaLabel = input('Pagination')
  readonly content = input<TemplateRef<void> | undefined>()
  readonly disabled = input(false, { transform: booleanAttribute })
  readonly nextText = input('Next')
  readonly pageIndex = model<number>(1)
  readonly previousText = input('Previous')
  readonly simple = input(false, { transform: booleanAttribute })
  readonly size = input<PaginationItemSizeType>('icon')
  readonly total = input<number>(1)

  readonly class = input<ClassValue>('')

  readonly Math = Math

  protected readonly classes = computed(() => mergeClasses(paginationVariants(), this.class()))
  readonly pages = computed<number[]>(() => Array.from({ length: Math.max(0, this.total()) }, (_, i) => i + 1))
  readonly navSize = computed(() => {
    const size = this.size()
    switch (size) {
      case 'icon-xs':
        return 'xs'
      case 'icon-sm':
        return 'sm'
      case 'icon-lg':
        return 'lg'
      default:
        return 'default'
    }
  })

  readonly clampedIndex = computed(() => {
    const total = Math.max(1, this.total())
    return Math.min(Math.max(1, this.pageIndex()), total)
  })

  goToPage(page: number): void {
    const max = Math.max(1, this.total())
    if (!this.disabled() && page >= 1 && page <= max && page !== this.pageIndex()) {
      this.pageIndex.set(page)
    }
  }
}
