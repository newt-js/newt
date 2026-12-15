import { ChangeDetectionStrategy }         from '@angular/core'
import { Component }                       from '@angular/core'
import { Injector }                        from '@angular/core'
import type { TemplateRef }                from '@angular/core'
import { ViewEncapsulation }               from '@angular/core'
import { afterNextRender }                 from '@angular/core'
import { booleanAttribute }                from '@angular/core'
import { computed }                        from '@angular/core'
import { effect }                          from '@angular/core'
import { forwardRef }                      from '@angular/core'
import { inject }                          from '@angular/core'
import { input }                           from '@angular/core'
import { isDevMode }                       from '@angular/core'
import { linkedSignal }                    from '@angular/core'
import { numberAttribute }                 from '@angular/core'
import { output }                          from '@angular/core'
import { signal }                          from '@angular/core'
import { viewChildren }                    from '@angular/core'
import type { ControlValueAccessor }       from '@angular/forms'
import { NG_VALUE_ACCESSOR }               from '@angular/forms'
import type { UiButtonVariant }            from '@newt-js/ui/button'
import { mergeClasses }                    from '@newt-js/ui/core'
import { noopFn }                          from '@newt-js/ui/core'
import type { ClassValue }                 from 'clsx'
// --------------------------------------------------------
import { UiCalendarGrid }                  from './calendar-grid'
import { UiCalendarI18nService }           from './calendar-i18n.service'
import { UiCalendarNavigation }            from './calendar-navigation'
import type { CalendarDayTemplateContext } from './calendar.types'
import type { CalendarMode }               from './calendar.types'
import type { CalendarValue }              from './calendar.types'
import type { UiCalendarCaptionLayout }    from './calendar.types'
import { generateCalendarDays }            from './calendar.utils'
import { getSelectedDatesArray }           from './calendar.utils'
import { isSameDay }                       from './calendar.utils'
import { makeSafeDate }                    from './calendar.utils'
import { normalizeCalendarValue }          from './calendar.utils'
import { calendarMonthVariants }           from './calendar.variants'
import { calendarMonthsVariants }          from './calendar.variants'
import { calendarVariants }                from './calendar.variants'

@Component({
  selector: 'ui-calendar, [ui-calendar]',
  imports: [UiCalendarNavigation, UiCalendarGrid],
  template: `
    <div [class]="monthsClasses()">
      @for (month of visibleMonths(); track month.key; let i = $index, last = $last) {
        <div [class]="monthClasses()">
          <ui-calendar-navigation
            [currentMonth]="month.month.toString()"
            [currentYear]="month.year.toString()"
            [minDate]="minDate()"
            [maxDate]="maxDate()"
            [disabled]="isDisabled()"
            [captionLayout]="captionLayout()"
            [buttonVariant]="buttonVariant()"
            [showPreviousButton]="i === 0"
            [showNextButton]="last"
            (monthChange)="onMonthChange($event, i)"
            (yearChange)="onYearChange($event, i)"
            (previousMonth)="previousMonth()"
            (nextMonth)="nextMonth()"
          />

          <ui-calendar-grid
            [calendarDays]="month.days"
            [disabled]="isDisabled()"
            [showOutsideDays]="showOutsideDays()"
            [showWeekNumbers]="showWeekNumbers()"
            [monthIndex]="i"
            [dayTemplate]="dayTemplate()"
            (dateSelect)="onDateSelect($event)"
            (previousMonth)="onGridPreviousMonth($event)"
            (nextMonth)="onGridNextMonth($event)"
            (navigateYear)="onNavigateYear($event)"
          />
        </div>
      }
    </div>
  `,
  providers: [
    // One per calendar, so `locale` affects only this instance.
    UiCalendarI18nService,
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => UiCalendar),
      multi: true,
    },
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    'data-slot': 'calendar',
    '[class]': 'classes()',
    '[attr.tabindex]': '0',
    '(focusout)': 'onFocusOut($event)',
  },
  exportAs: 'uiCalendar',
})
export class UiCalendar implements ControlValueAccessor {
  private readonly injector = inject(Injector)
  private readonly calendarI18n = inject(UiCalendarI18nService)
  private readonly gridRefs = viewChildren(UiCalendarGrid)

  constructor() {
    effect(() => this.calendarI18n.localeOverride.set(this.locale() ?? null))
  }

  // The roving focus lives in the first rendered month.
  private gridRef(): UiCalendarGrid | undefined {
    return this.gridRefs()[0]
  }

  private clearFocus(): void {
    for (const grid of this.gridRefs()) {
      grid.setFocusedDayIndex(-1)
    }
  }

  /** Goes back to the month of the value; the date picker calls it when it opens. */
  resetNavigation(): void {
    const value = this.currentDate()
    this.currentMonthValue.set(value.getMonth().toString())
    this.currentYearValue.set(value.getFullYear().toString())
    this.clearFocus()
  }

  readonly class = input<ClassValue>('')
  readonly mode = input<CalendarMode>('single')
  readonly value = input<CalendarValue>(null)
  readonly valueChange = output<CalendarValue>()
  readonly minDate = input<Date | null>(null)
  readonly maxDate = input<Date | null>(null)
  readonly disabled = input(false, { transform: booleanAttribute })
  readonly captionLayout = input<UiCalendarCaptionLayout>('label')
  readonly buttonVariant = input<UiButtonVariant>('ghost')
  readonly showOutsideDays = input(true, { transform: booleanAttribute })
  readonly disabledDates = input<Date[]>([])
  readonly numberOfMonths = input(1, { transform: numberAttribute })
  /** Adds a leading column with the number of each week. */
  readonly showWeekNumbers = input(false, { transform: booleanAttribute })
  /** Always render six weeks, so the calendar keeps its height from month to month. */
  readonly fixedWeeks = input(false, { transform: booleanAttribute })
  /** BCP 47 locale for names and labels, such as `fr-FR`; falls back to `UiI18nService`'s. */
  readonly locale = input<string | undefined>(undefined)
  /** Each day button's content; gets the `CalendarDay` as `let-day`. */
  readonly dayTemplate = input<TemplateRef<CalendarDayTemplateContext> | null>(null)


  private onChange: (value: CalendarValue) => void = noopFn
  private onTouched: () => void = noopFn
  private readonly disabledByForm = signal(false)
  protected readonly isDisabled = computed(() => this.disabled() || this.disabledByForm())

  /** Follows `value`; a form writes here, so its writes emit nothing. */
  private readonly current = linkedSignal(() => this.value())
  private readonly normalizedValue = computed(() => normalizeCalendarValue(this.current()))
  private readonly currentDate = computed(() => {
    const val = this.normalizedValue()
    const mode = this.mode()

    if (!val) {
      return new Date()
    }

    if (mode === 'single') {
      return val as Date
    }

    if (Array.isArray(val) && val.length > 0) {
      return val[0]
    }

    return new Date()
  })

  protected readonly currentMonthValue = linkedSignal(() => this.currentDate().getMonth().toString())
  protected readonly currentYearValue = linkedSignal(() => this.currentDate().getFullYear().toString())

  protected readonly classes = computed(() => mergeClasses(calendarVariants(), this.class()))

  protected readonly monthsClasses = computed(() => mergeClasses(calendarMonthsVariants()))

  protected readonly monthClasses = computed(() => mergeClasses(calendarMonthVariants()))

  private readonly navigationDate = computed(() => {
    const currentDate = this.currentDate()
    const navigationDate = makeSafeDate(
      Number.parseInt(this.currentYearValue()),
      Number.parseInt(this.currentMonthValue()),
      currentDate.getDate(),
    )

    return Number.isNaN(navigationDate.getTime()) ? currentDate : navigationDate
  })

  protected readonly visibleMonths = computed(() => {
    const base = this.navigationDate()
    const mode = this.mode()
    const selectedDates = getSelectedDatesArray(this.normalizedValue(), mode)
    const total = Math.max(1, this.numberOfMonths())

    const weekStartsOn = this.calendarI18n.weekStartsOn()

    return Array.from({ length: total }, (_, offset) => {
      const monthDate = makeSafeDate(base.getFullYear(), base.getMonth() + offset, 1)
      const year = monthDate.getFullYear()
      const month = monthDate.getMonth()

      return {
        key: `${year}-${month}`,
        year,
        month,
        days: generateCalendarDays({
          year,
          month,
          mode,
          selectedDates,
          minDate: this.minDate(),
          maxDate: this.maxDate(),
          disabled: this.isDisabled(),
          disabledDates: this.disabledDates(),
          weekStartsOn,
          fixedWeeks: this.fixedWeeks(),
        }),
      }
    })
  })

  protected readonly calendarDays = computed(() => this.visibleMonths()[0].days)

  // `monthOffset` is the position of the month whose caption changed: a dropdown on the second month moves the
  // navigation base back by one.
  protected onMonthChange(monthIndex: string, monthOffset = 0): void {
    if (!monthIndex?.trim()) {
      if (isDevMode()) {
        console.warn('Invalid month index received:', monthIndex)
      }
      return
    }

    const parsedMonth = Number.parseInt(monthIndex, 10)
    if (Number.isNaN(parsedMonth) || parsedMonth < 0 || parsedMonth > 11) {
      if (isDevMode()) {
        console.warn('Invalid month value:', monthIndex, 'parsed as:', parsedMonth)
      }
      return
    }

    const displayed = this.displayedMonth(monthOffset)
    this.rebaseNavigation(makeSafeDate(displayed.year, parsedMonth, 1), monthOffset)
  }

  protected onYearChange(year: string, monthOffset = 0): void {
    if (!year?.trim()) {
      if (isDevMode()) {
        console.warn('Invalid year received:', year)
      }
      return
    }

    const parsedYear = Number.parseInt(year, 10)
    if (Number.isNaN(parsedYear) || parsedYear < 1900 || parsedYear > 2100) {
      if (isDevMode()) {
        console.warn('Invalid year value:', year, 'parsed as:', parsedYear)
      }
      return
    }

    const displayed = this.displayedMonth(monthOffset)
    this.rebaseNavigation(makeSafeDate(parsedYear, displayed.month, 1), monthOffset)
  }

  private displayedMonth(monthOffset: number): { year: number, month: number } {
    const months = this.visibleMonths()
    return months[monthOffset] ?? months[0]
  }

  // Moves the navigation so that the month at `monthOffset` renders `target`.
  private rebaseNavigation(target: Date, monthOffset: number): void {
    const base = makeSafeDate(target.getFullYear(), target.getMonth() - monthOffset, 1)
    this.currentMonthValue.set(base.getMonth().toString())
    this.currentYearValue.set(base.getFullYear().toString())
    this.clearFocus()
  }

  protected previousMonth(): void {
    const month = Number.parseInt(this.currentMonthValue())
    const year = Number.parseInt(this.currentYearValue())

    const date = makeSafeDate(year, month - 1, 1)

    this.currentMonthValue.set(date.getMonth().toString())
    this.currentYearValue.set(date.getFullYear().toString())

    this.clearFocus()
  }

  protected nextMonth(): void {
    const month = Number.parseInt(this.currentMonthValue())
    const year = Number.parseInt(this.currentYearValue())

    const date = makeSafeDate(year, month + 1, 1)

    this.currentMonthValue.set(date.getMonth().toString())
    this.currentYearValue.set(date.getFullYear().toString())

    this.clearFocus()
  }

  protected onNavigateYear(direction: number): void {
    const current = this.currentDate()
    const month = Number.parseInt(this.currentMonthValue())
    const year = Number.parseInt(this.currentYearValue())
    const baseYear = Number.isNaN(year) ? current.getFullYear() : year
    const baseMonth = Number.isNaN(month) ? current.getMonth() : month
    const newDate = makeSafeDate(baseYear + direction, baseMonth, 1)
    this.currentYearValue.set(newDate.getFullYear().toString())
    afterNextRender(() => this.gridRef()?.resetFocus(), { injector: this.injector })
  }

  protected onGridPreviousMonth(event: { position: string, dayOfWeek: number }): void {
    this.previousMonth()
    afterNextRender(() => this.resetFocusAfterNavigation(event.position, event.dayOfWeek), {
      injector: this.injector,
    })
  }

  protected onGridNextMonth(event: { position: string, dayOfWeek: number }): void {
    this.nextMonth()
    afterNextRender(() => this.resetFocusAfterNavigation(event.position, event.dayOfWeek), {
      injector: this.injector,
    })
  }

  protected onDateSelect(event: { date: Date, index: number }): void {
    this.selectDate(event.date)
  }

  private selectDate(date: Date): void {
    if (this.isDisabled()) {
      return
    }

    const mode = this.mode()
    const currentValue = this.normalizedValue()

    if (mode === 'single') {
      this.current.set(date)
    } else if (mode === 'multiple') {
      const selectedDates = Array.isArray(currentValue) ? [...currentValue] : []
      const existingIndex = selectedDates.findIndex(d => isSameDay(d, date))

      if (existingIndex >= 0) {
        selectedDates.splice(existingIndex, 1)
      } else {
        selectedDates.push(date)
      }

      this.current.set(selectedDates.length > 0 ? selectedDates : null)
    } else if (mode === 'range') {
      const selectedDates = Array.isArray(currentValue) ? [...currentValue] : []

      if (selectedDates.length === 0) {
        this.current.set([date])
      } else if (selectedDates.length === 1) {
        const start = selectedDates[0]
        if (date.getTime() < start.getTime()) {
          this.current.set([date, start])
        } else if (isSameDay(date, start)) {
          this.current.set(null)
        } else {
          this.current.set([start, date])
        }
      } else {
        this.current.set([date])
      }
    }

    const value = this.normalizedValue()
    this.valueChange.emit(value)
    this.onChange(value)
  }

  /** Touched once focus leaves the calendar, not while it moves between its days. */
  protected onFocusOut(event: FocusEvent): void {
    const host = event.currentTarget as HTMLElement
    if (!host.contains(event.relatedTarget as Node | null)) {
      this.onTouched()
    }
  }

  private resetFocusAfterNavigation(position = 'default', dayOfWeek = -1): void {
    const days = this.calendarDays()
    let targetIndex = -1

    switch (position) {
      case 'first':
        targetIndex = days.findIndex(day => !day.isDisabled)
        break
      case 'last':
        for (let i = days.length - 1; i >= 0; i--) {
          if (!days[i].isDisabled) {
            targetIndex = i
            break
          }
        }
        break
      case 'firstWeek':
        if (dayOfWeek >= 0 && dayOfWeek < 7) {
          targetIndex = this.findEnabledInRange(dayOfWeek, 0, days)
        }
        break
      case 'lastWeek':
        if (dayOfWeek >= 0) {
          const lastWeekStart = Math.floor((days.length - 1) / 7) * 7
          const targetIdx = Math.min(lastWeekStart + dayOfWeek, days.length - 1)
          targetIndex = this.findEnabledInRange(targetIdx, days.length - 1, days)
        }
        break
      default: {
        const selectedIndex = days.findIndex(day => day.isSelected)
        const todayIndex = days.findIndex(day => day.isToday && day.isCurrentMonth)
        const firstEnabledIndex = days.findIndex(day => day.isCurrentMonth && !day.isDisabled)

        targetIndex =
          selectedIndex >= 0 ? selectedIndex : todayIndex >= 0 ? todayIndex : Math.max(firstEnabledIndex, 0)
        break
      }
    }

    if (targetIndex >= 0) {
      this.gridRef()?.setFocusedDayIndex(targetIndex)
    }
  }

  private findEnabledInRange(start: number, fallback: number, days: { isDisabled: boolean }[]): number {
    const clampedStart = Math.max(0, Math.min(start, days.length - 1))
    const clampedFallback = Math.max(0, Math.min(fallback, days.length - 1))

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

    return clampedFallback
  }

  writeValue(value: CalendarValue): void {
    this.current.set(value)
  }

  registerOnChange(fn: (value: CalendarValue) => void): void {
    this.onChange = fn
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn
  }

  setDisabledState(isDisabled: boolean): void {
    this.disabledByForm.set(isDisabled)
  }
}
