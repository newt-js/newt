import { Directionality }                  from '@angular/cdk/bidi'
import { NgTemplateOutlet }                from '@angular/common'
import { ChangeDetectionStrategy }         from '@angular/core'
import { Component }                       from '@angular/core'
import type { ElementRef }                 from '@angular/core'
import type { TemplateRef }                from '@angular/core'
import { ViewEncapsulation }               from '@angular/core'
import { booleanAttribute }                from '@angular/core'
import { computed }                        from '@angular/core'
import { inject }                          from '@angular/core'
import { input }                           from '@angular/core'
import { numberAttribute }                 from '@angular/core'
import { output }                          from '@angular/core'
import { signal }                          from '@angular/core'
import { viewChild }                       from '@angular/core'
// --------------------------------------------------------
import { mergeClasses }                    from '../../utils/merge-classes'
import { UiCalendarI18nService }           from './calendar-i18n.service'
import type { CalendarDay }                from './calendar.types'
import type { CalendarDayTemplateContext } from './calendar.types'
import { getDayAriaLabel }                 from './calendar.utils'
import { getDayId }                        from './calendar.utils'
import { calendarDayButtonVariants }       from './calendar.variants'
import { calendarDayVariants }             from './calendar.variants'
import { calendarRowVariants }             from './calendar.variants'
import { calendarWeekdayVariants }         from './calendar.variants'
import { calendarWeekdaysVariants }        from './calendar.variants'
import { calendarWeeksVariants }           from './calendar.variants'

// With week numbers on: the number column, then the seven days.
const WEEK_NUMBER_COLUMNS = 'grid-cols-[var(--cell-size)_repeat(7,minmax(var(--cell-size),1fr))]'

@Component({
  selector: 'ui-calendar-grid',
  imports: [NgTemplateOutlet],
  template: `
    <div #gridContainer class="w-full">
      <div [class]="weekdaysClasses()" role="row">
        @if (showWeekNumbers()) {
          <div class="w-(--cell-size) select-none" role="columnheader"></div>
        }
        @for (weekday of effectiveWeekdays(); track weekday) {
          <div [class]="weekdayClasses()" role="columnheader" [attr.aria-label]="weekday">
            {{ shortWeekday(weekday) }}
          </div>
        }
      </div>

      <div [class]="weeksClasses()" role="rowgroup">
        @for (week of weeks(); track $index; let weekIndex = $index) {
          <div [class]="rowClasses()" role="row">
            @if (showWeekNumbers()) {
              <div
                role="rowheader"
                class="text-muted-foreground flex size-(--cell-size) items-center justify-center text-center text-[0.8rem] select-none"
              >
                {{ weekNumber(week[0].date) }}
              </div>
            }
            @for (day of week; track day.date.getTime(); let dayIndex = $index) {
              @let i = weekIndex * 7 + dayIndex;
              <div
                role="gridcell"
                [class]="dayContainerClasses(day)"
                [attr.aria-selected]="day.isSelected"
                [attr.data-selected]="day.isSelected ? 'true' : null"
                [attr.data-today]="day.isToday ? 'true' : null"
                [attr.data-outside]="day.isCurrentMonth ? null : 'true'"
                [attr.data-disabled]="day.isDisabled ? 'true' : null"
                [attr.data-range-start]="day.isRangeStart ? 'true' : null"
                [attr.data-range-middle]="day.isInRange ? 'true' : null"
                [attr.data-range-end]="day.isRangeEnd ? 'true' : null"
              >
                <button
                  type="button"
                  [id]="getDayId(i)"
                  [class]="dayButtonClasses(day)"
                  (click)="onDayClick(day.date, i)"
                  [disabled]="day.isDisabled"
                  [attr.data-day]="getDayLabel(day)"
                  [attr.aria-label]="getDayAriaLabel(day)"
                  [attr.tabindex]="getFocusedDayIndex() === i ? 0 : -1"
                >
                  @if (dayTemplate(); as dayTemplate) {
                    <ng-container *ngTemplateOutlet="dayTemplate; context: { $implicit: day }" />
                  } @else {
                    {{ day.date.getDate() }}
                  }
                </button>
              </div>
            }
          </div>
        }
      </div>
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    class: 'w-full',
    '[attr.role]': '"grid"',
    '(keydown.{arrowleft,arrowright,arrowup,arrowdown,home,end,pageup,pagedown,enter,space}.prevent)':
      'onKeyDown($event)',
  },
  exportAs: 'uiCalendarGrid',
})
export class UiCalendarGrid {
  private readonly calendarI18n = inject(UiCalendarI18nService)
  private readonly directionality = inject(Directionality, { optional: true })
  private readonly gridContainer = viewChild.required<ElementRef<HTMLElement>>('gridContainer')

  readonly calendarDays = input.required<CalendarDay[]>()
  readonly disabled = input<boolean>(false)
  readonly showOutsideDays = input(true, { transform: booleanAttribute })
  /** Adds a leading column with the number of each week. */
  readonly showWeekNumbers = input(false, { transform: booleanAttribute })
  /** Position of this grid in a multi-month calendar; scopes the day ids. */
  readonly monthIndex = input(0, { transform: numberAttribute })
  /** Each day button's content; the day number when not set. */
  readonly dayTemplate = input<TemplateRef<CalendarDayTemplateContext> | null>(null)

  readonly dateSelect = output<{ date: Date, index: number }>()
  readonly previousMonth = output<{ position: string, dayOfWeek: number }>()
  readonly nextMonth = output<{ position: string, dayOfWeek: number }>()
  readonly navigateYear = output<number>()

  protected readonly effectiveWeekdays = this.calendarI18n.weekdays

  // The week that holds January 1st is week 1. Two digits.
  protected weekNumber(weekStart: Date): string {
    const weekStartsOn = this.calendarI18n.weekStartsOn()
    const startOfWeek = (date: Date): Date => {
      const start = new Date(date.getFullYear(), date.getMonth(), date.getDate())
      start.setDate(start.getDate() - ((start.getDay() - weekStartsOn + 7) % 7))
      return start
    }
    const first = startOfWeek(weekStart)
    const last = new Date(first.getFullYear(), first.getMonth(), first.getDate() + 6)
    const firstWeek = startOfWeek(new Date(last.getFullYear(), 0, 1))
    const diff = Math.round((first.getTime() - firstWeek.getTime()) / (7 * 24 * 60 * 60 * 1000))
    return String(diff + 1).padStart(2, '0')
  }

  // The header shows two letters ("Su", "Mo"); the short name stays as the accessible name.
  protected shortWeekday(weekday: string): string {
    return Array.from(weekday).slice(0, 2).join('')
  }

  private readonly focusedDayIndex = signal<number>(-1)

  protected readonly weekdaysClasses = computed(() =>
    mergeClasses(calendarWeekdaysVariants(), this.showWeekNumbers() && WEEK_NUMBER_COLUMNS),
  )

  protected readonly weekdayClasses = computed(() => mergeClasses(calendarWeekdayVariants()))

  protected readonly weeksClasses = computed(() => mergeClasses(calendarWeeksVariants()))

  protected readonly rowClasses = computed(() =>
    mergeClasses(calendarRowVariants(), this.showWeekNumbers() && WEEK_NUMBER_COLUMNS),
  )

  protected readonly weeks = computed(() => {
    const days = this.calendarDays()
    return Array.from({ length: Math.ceil(days.length / 7) }, (_, i) => days.slice(i * 7, i * 7 + 7))
  })

  protected dayContainerClasses(day: CalendarDay): string {
    return mergeClasses(
      calendarDayVariants({
        selected: day.isSelected,
        today: day.isToday,
        rangeStart: day.isRangeStart ?? false,
        rangeMiddle: day.isInRange ?? false,
        rangeEnd: day.isRangeEnd ?? false,
      }),
      !day.isCurrentMonth && !this.showOutsideDays() && 'invisible',
    )
  }

  protected dayButtonClasses(day: CalendarDay): string {
    return mergeClasses(
      calendarDayButtonVariants({
        selected: day.isSelected,
        outside: !day.isCurrentMonth,
        disabled: day.isDisabled,
        rangeStart: day.isRangeStart ?? false,
        rangeEnd: day.isRangeEnd ?? false,
        rangeMiddle: day.isInRange ?? false,
      }),
    )
  }

  protected onDayClick(date: Date, index: number): void {
    if (this.disabled()) {
      return
    }
    this.focusedDayIndex.set(index)
    this.dateSelect.emit({ date, index })
  }

  protected getDayId(index: number): string {
    return getDayId(index, this.monthIndex())
  }

  protected getDayAriaLabel(day: CalendarDay): string {
    return getDayAriaLabel(day, this.calendarI18n.locale(), this.calendarI18n.labels())
  }

  // Exposed as `data-day`.
  protected getDayLabel(day: CalendarDay): string {
    return day.date.toLocaleDateString(this.calendarI18n.locale())
  }

  protected getFocusedDayIndex(): number {
    const focused = this.focusedDayIndex()
    if (focused >= 0) {
      return focused
    }

    const days = this.calendarDays()
    const selectedIndex = days.findIndex(day => day.isSelected)
    if (selectedIndex >= 0) {
      return selectedIndex
    }

    const todayIndex = days.findIndex(day => day.isToday && day.isCurrentMonth)
    if (todayIndex >= 0) {
      return todayIndex
    }

    const firstCurrentMonthIndex = days.findIndex(day => day.isCurrentMonth && !day.isDisabled)
    return firstCurrentMonthIndex >= 0 ? firstCurrentMonthIndex : 0
  }

  setFocusedDayIndex(index: number): void {
    this.focusedDayIndex.set(index)
    this.setFocus(index)
  }

  /** Focuses the selected day, else today, else the month's first enabled day. */
  resetFocus(): void {
    const targetIndex = this.getFocusedDayIndex()
    this.setFocus(targetIndex)
  }

  onKeyDown(e: Event): void {
    if (this.disabled()) {
      return
    }

    const event = e as KeyboardEvent
    const days = this.calendarDays()
    if (days.length === 0) {
      return
    }

    const currentIndex = this.getFocusedDayIndex()
    let newIndex: number | null = null

    switch (event.key) {
      // Days are laid out in reading order: in RTL the left arrow moves to the next day.
      case 'ArrowLeft':
        newIndex = this.navigate(currentIndex, this.isRtl() ? 1 : -1, days)
        break
      case 'ArrowRight':
        newIndex = this.navigate(currentIndex, this.isRtl() ? -1 : 1, days)
        break
      case 'ArrowUp':
        newIndex = this.navigate(currentIndex, -7, days)
        break
      case 'ArrowDown':
        newIndex = this.navigate(currentIndex, 7, days)
        break
      case 'Home':
        newIndex = this.findEnabledInRange(
          Math.floor(currentIndex / 7) * 7,
          Math.floor(currentIndex / 7) * 7 + 6,
          days,
        )
        break
      case 'End':
        newIndex = this.findEnabledInRange(
          Math.floor(currentIndex / 7) * 7 + 6,
          Math.floor(currentIndex / 7) * 7,
          days,
          true,
        )
        break
      case 'PageUp':
        if (event.ctrlKey) {
          this.navigateYear.emit(-1)
        } else {
          this.previousMonth.emit({ position: 'default', dayOfWeek: -1 })
        }
        break
      case 'PageDown':
        if (event.ctrlKey) {
          this.navigateYear.emit(1)
        } else {
          this.nextMonth.emit({ position: 'default', dayOfWeek: -1 })
        }
        break
      case 'Enter':
      case ' ': {
        const focusedDay = days[currentIndex]
        if (focusedDay && !focusedDay.isDisabled) {
          this.dateSelect.emit({ date: focusedDay.date, index: currentIndex })
        }
        break
      }
      default:
        break
    }

    if (newIndex !== null && newIndex !== currentIndex) {
      this.setFocus(newIndex)
    }
  }

  private isRtl(): boolean {
    return this.directionality?.value === 'rtl'
  }

  private navigate(currentIndex: number, step: number, days: CalendarDay[]): number | null {
    const targetIndex = currentIndex + step

    if (targetIndex >= 0 && targetIndex < days.length) {
      return this.findEnabledInRange(targetIndex, currentIndex, days)
    }

    // Past the month's edge: move the month and tell the calendar where focus lands. Up and down keep the column.
    const dayOfWeek = currentIndex % 7

    if (step === -1) {
      this.previousMonth.emit({ position: 'last', dayOfWeek: -1 })
    } else if (step === 1) {
      this.nextMonth.emit({ position: 'first', dayOfWeek: -1 })
    } else if (step === -7) {
      this.previousMonth.emit({ position: 'lastWeek', dayOfWeek })
    } else if (step === 7) {
      this.nextMonth.emit({ position: 'firstWeek', dayOfWeek })
    }

    return null
  }

  private findEnabledInRange(start: number, fallback: number, days: CalendarDay[], reverse = false): number {
    const clampedStart = Math.max(0, Math.min(start, days.length - 1))
    const clampedFallback = Math.max(0, Math.min(fallback, days.length - 1))

    if (!reverse) {
      for (let i = clampedStart; i < days.length; i++) {
        if (!days[i].isDisabled) {
          return i
        }
      }
      for (let i = clampedStart - 1; i >= 0; i--) {
        if (!days[i].isDisabled) {
          return i
        }
      }
    } else {
      for (let i = clampedStart; i >= 0; i--) {
        if (!days[i].isDisabled) {
          return i
        }
      }
      for (let i = clampedStart + 1; i < days.length; i++) {
        if (!days[i].isDisabled) {
          return i
        }
      }
    }

    return clampedFallback
  }

  private setFocus(index: number): void {
    this.focusedDayIndex.set(index)
    setTimeout(() => {
      const dayElement = this.gridContainer()?.nativeElement.querySelector(
        `#${getDayId(index, this.monthIndex())}`,
      ) as HTMLElement
      dayElement?.focus()
    }, 0)
  }
}
