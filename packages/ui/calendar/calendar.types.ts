import type { UiDayOfWeek } from '@newt-js/ui/core'

export type CalendarMode = 'single' | 'multiple' | 'range'
export type CalendarValue = Date | Date[] | null

/**
 * `label`: "{Month} {Year}" as text. `dropdown`: a select for each. `dropdown-months`: a month select and the year
 * as text. `dropdown-years`: the month as text and a year select.
 */
export type UiCalendarCaptionLayout = 'label' | 'dropdown' | 'dropdown-months' | 'dropdown-years'

export interface CalendarDay {
  date: Date
  isCurrentMonth: boolean
  isToday: boolean
  isSelected: boolean
  isDisabled: boolean
  isRangeStart?: boolean
  isRangeEnd?: boolean
  isInRange?: boolean
  id?: string
}

/** Context handed to a `dayTemplate`: the day is the implicit value (`let-day`). */
export interface CalendarDayTemplateContext {
  $implicit: CalendarDay
}

export interface CalendarDayConfig {
  year: number
  month: number
  mode: CalendarMode
  selectedDates: Date[]
  minDate: Date | null
  maxDate: Date | null
  disabled: boolean
  /** Individual days that cannot be selected, on top of the min/max range. */
  disabledDates?: Date[]
  /** 0 = Sunday … 6 = Saturday. Defaults to 0. */
  weekStartsOn?: UiDayOfWeek
  /** Always render six weeks. */
  fixedWeeks?: boolean
}
