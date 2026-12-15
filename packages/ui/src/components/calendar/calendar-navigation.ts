import { ChangeDetectionStrategy }      from '@angular/core'
import { Component }                    from '@angular/core'
import { ViewEncapsulation }            from '@angular/core'
import { booleanAttribute }             from '@angular/core'
import { computed }                     from '@angular/core'
import { inject }                       from '@angular/core'
import { input }                        from '@angular/core'
import { output }                       from '@angular/core'
import { NgIcon }                       from '@ng-icons/core'
import { provideIcons }                 from '@ng-icons/core'
import { lucideChevronDown }            from '@ng-icons/lucide'
import { lucideChevronLeft }            from '@ng-icons/lucide'
import { lucideChevronRight }           from '@ng-icons/lucide'
// --------------------------------------------------------
import { mergeClasses }                 from '../../utils/merge-classes'
import { UiButton }                     from '../button/button'
import type { UiButtonVariant }         from '../button/button.variants'
import { UiCalendarI18nService }        from './calendar-i18n.service'
import type { UiCalendarCaptionLayout } from './calendar.types'
import { calendarCaptionLabelVariants } from './calendar.variants'
import { calendarCaptionVariants }      from './calendar.variants'
import { calendarDropdownRootVariants } from './calendar.variants'
import { calendarDropdownVariants }     from './calendar.variants'
import { calendarDropdownsVariants }    from './calendar.variants'
import { calendarNavButtonVariants }    from './calendar.variants'
import { calendarNavSpacerVariants }    from './calendar.variants'
import { calendarNavVariants }          from './calendar.variants'

@Component({
  selector: 'ui-calendar-navigation',
  imports: [UiButton, NgIcon],
  template: `
    <div [class]="navClasses()">
      @if (showPreviousButton()) {
        <button
          type="button"
          ui-button
          [variant]="buttonVariant()"
          [class]="navButtonClasses()"
          (click)="onPreviousClick()"
          [disabled]="isPreviousDisabled()"
          [attr.aria-label]="labels().previousMonth"
        >
          <ng-icon name="lucideChevronLeft" class="size-4! rtl:rotate-180" />
        </button>
      } @else {
        <div [class]="navSpacerClasses()" aria-hidden="true"></div>
      }

      @if (showNextButton()) {
        <button
          type="button"
          ui-button
          [variant]="buttonVariant()"
          [class]="navButtonClasses()"
          (click)="onNextClick()"
          [disabled]="isNextDisabled()"
          [attr.aria-label]="labels().nextMonth"
        >
          <ng-icon name="lucideChevronRight" class="size-4! rtl:rotate-180" />
        </button>
      } @else {
        <div [class]="navSpacerClasses()" aria-hidden="true"></div>
      }
    </div>

    <div data-slot="calendar-caption" [class]="captionClasses()">
      @if (captionLayout() === 'label') {
        <span [class]="captionLabelClasses()">{{ monthYearLabel() }}</span>
      } @else {
        <div [class]="dropdownsClasses()">
          @if (showMonthDropdown()) {
            <!-- An invisible native select on top of the label: the browser owns the popup, the span the looks. -->
            <div data-slot="calendar-dropdown-root" [class]="dropdownRootClasses()">
              <select
                [class]="dropdownClasses()"
                [disabled]="disabled()"
                (change)="onMonthChange($event)"
                [attr.aria-label]="labels().chooseMonth ?? 'Choose the month'"
              >
                @for (month of months(); track month; let monthIndex = $index) {
                  <option [value]="monthIndex" [selected]="monthIndex === selectedMonthIndex()">{{ month }}</option>
                }
              </select>

              <span [class]="captionLabelClasses()" aria-hidden="true">
                {{ currentMonthName() }}
                <ng-icon name="lucideChevronDown" class="text-muted-foreground size-3.5!" />
              </span>
            </div>
          } @else {
            <span [class]="captionLabelClasses()">{{ longMonthName() }}</span>
          }

          @if (showYearDropdown()) {
            <div data-slot="calendar-dropdown-root" [class]="dropdownRootClasses()">
              <select
                [class]="dropdownClasses()"
                [disabled]="disabled()"
                (change)="onYearChange($event)"
                [attr.aria-label]="labels().chooseYear ?? 'Choose the year'"
              >
                @for (year of availableYears(); track year) {
                  <option [value]="year" [selected]="year.toString() === currentYear()">{{ year }}</option>
                }
              </select>

              <span [class]="captionLabelClasses()" aria-hidden="true">
                {{ currentYear() }}
                <ng-icon name="lucideChevronDown" class="text-muted-foreground size-3.5!" />
              </span>
            </div>
          } @else {
            <span [class]="captionLabelClasses()">{{ currentYear() }}</span>
          }
        </div>
      }
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  viewProviders: [provideIcons({ lucideChevronDown, lucideChevronLeft, lucideChevronRight })],
  host: {
    class: 'block w-full',
  },
  exportAs: 'uiCalendarNavigation',
})
export class UiCalendarNavigation {
  private readonly calendarI18n = inject(UiCalendarI18nService)

  readonly currentMonth = input.required<string>()
  readonly currentYear = input.required<string>()
  readonly minDate = input<Date | null>(null)
  readonly maxDate = input<Date | null>(null)
  readonly disabled = input<boolean>(false)
  readonly captionLayout = input<UiCalendarCaptionLayout>('label')
  readonly buttonVariant = input<UiButtonVariant>('ghost')
  // In a multi-month calendar the first month owns the previous arrow and the last one the next arrow. A hidden
  // arrow leaves a spacer, so the caption stays centered.
  readonly showPreviousButton = input(true, { transform: booleanAttribute })
  readonly showNextButton = input(true, { transform: booleanAttribute })

  readonly monthChange = output<string>()
  readonly yearChange = output<string>()
  readonly previousMonth = output<void>()
  readonly nextMonth = output<void>()
  readonly months = this.calendarI18n.shortMonths
  protected readonly labels = this.calendarI18n.labels

  protected readonly navClasses = computed(() => mergeClasses(calendarNavVariants()))
  protected readonly navButtonClasses = computed(() => mergeClasses(calendarNavButtonVariants()))
  protected readonly navSpacerClasses = computed(() => mergeClasses(calendarNavSpacerVariants()))
  protected readonly captionClasses = computed(() => mergeClasses(calendarCaptionVariants()))
  protected readonly dropdownsClasses = computed(() => mergeClasses(calendarDropdownsVariants()))
  protected readonly dropdownRootClasses = computed(() => mergeClasses(calendarDropdownRootVariants()))
  protected readonly dropdownClasses = computed(() => mergeClasses(calendarDropdownVariants()))
  protected readonly captionLabelClasses = computed(() =>
    mergeClasses(calendarCaptionLabelVariants({ layout: this.captionLayout() === 'label' ? 'label' : 'dropdown' })),
  )

  protected readonly showMonthDropdown = computed(() => {
    const layout = this.captionLayout()
    return layout === 'dropdown' || layout === 'dropdown-months'
  })

  protected readonly showYearDropdown = computed(() => {
    const layout = this.captionLayout()
    return layout === 'dropdown' || layout === 'dropdown-years'
  })

  protected readonly availableYears = computed(() => {
    const minYear = this.minDate()?.getFullYear() ?? new Date().getFullYear() - 10
    const maxYear = this.maxDate()?.getFullYear() ?? new Date().getFullYear() + 10
    const years = []
    for (let i = minYear; i <= maxYear; i++) {
      years.push(i)
    }
    return years
  })

  protected readonly selectedMonthIndex = computed(() => {
    const selectedMonth = Number.parseInt(this.currentMonth(), 10)
    const monthList = this.months()
    return !Number.isNaN(selectedMonth) && monthList[selectedMonth] ? selectedMonth : new Date().getMonth()
  })

  protected readonly currentMonthName = computed(() => this.months()[this.selectedMonthIndex()])

  protected readonly longMonthName = computed(() => {
    const parsedMonth = Number.parseInt(this.currentMonth(), 10)
    const month = Number.isNaN(parsedMonth) ? new Date().getMonth() : parsedMonth
    const longMonths = this.calendarI18n.longMonths()
    return longMonths[month] ?? longMonths[new Date().getMonth()]
  })

  protected readonly monthYearLabel = computed(() => `${this.longMonthName()} ${this.currentYear()}`)

  protected readonly isPreviousDisabled = computed(() => {
    if (this.disabled()) {
      return true
    }

    const minDate = this.minDate()
    if (!minDate) {
      return false
    }

    const currentMonth = Number.parseInt(this.currentMonth())
    const currentYear = Number.parseInt(this.currentYear())
    const firstDayOfCurrentMonth = new Date(currentYear, currentMonth, 1)

    return minDate.getTime() >= firstDayOfCurrentMonth.getTime()
  })

  protected readonly isNextDisabled = computed(() => {
    if (this.disabled()) {
      return true
    }

    const maxDate = this.maxDate()
    if (!maxDate) {
      return false
    }

    const currentMonth = Number.parseInt(this.currentMonth())
    const currentYear = Number.parseInt(this.currentYear())
    const nextMonth = new Date(currentYear, currentMonth + 1, 1)

    return nextMonth.getTime() > maxDate.getTime()
  })

  protected onPreviousClick(): void {
    this.previousMonth.emit()
  }

  protected onNextClick(): void {
    this.nextMonth.emit()
  }

  protected onMonthChange(event: Event): void {
    this.monthChange.emit((event.target as HTMLSelectElement).value)
  }

  protected onYearChange(event: Event): void {
    this.yearChange.emit((event.target as HTMLSelectElement).value)
  }
}
