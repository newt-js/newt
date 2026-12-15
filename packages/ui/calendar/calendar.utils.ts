import { DEFAULT_CALENDAR_LABELS } from '@newt-js/ui/core'
import { DEFAULT_LOCALE }          from '@newt-js/ui/core'
import type { UiCalendarLabels }   from '@newt-js/ui/core'
// --------------------------------------------------------
import type { CalendarDay }        from './calendar.types'
import type { CalendarDayConfig }  from './calendar.types'
import type { CalendarMode }       from './calendar.types'
import type { CalendarValue }      from './calendar.types'

export const calendarMonths = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const

// Hardcoded, like `calendarMonths`: `toLocaleString` would follow the browser locale and mix languages in the header.
export const calendarMonthsLong = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const

export const calendarWeekdays = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'] as const

export function isSameDay(date1: Date, date2: Date): boolean {
  return (
    date1.getFullYear() === date2.getFullYear() &&
    date1.getMonth() === date2.getMonth() &&
    date1.getDate() === date2.getDate()
  )
}

// The bounds are compared by day, so a minDate with a time of day (`new Date()`) still leaves that day selectable.
export function isDateDisabled(
  date: Date,
  minDate: Date | null,
  maxDate: Date | null,
  disabledDates?: Date[],
): boolean {
  const day = startOfDay(date)
  if ((minDate && day < startOfDay(minDate)) || (maxDate && day > startOfDay(maxDate))) {
    return true
  }

  return !!disabledDates?.some(disabledDate => isSameDay(date, disabledDate))
}

function startOfDay(date: Date): Date {
  const day = new Date(date)
  day.setHours(0, 0, 0, 0)
  return day
}

export function generateCalendarDays(config: CalendarDayConfig): CalendarDay[] {
  const {
    year,
    month,
    mode,
    selectedDates,
    minDate,
    maxDate,
    disabled,
    disabledDates,
    weekStartsOn = 0,
    fixedWeeks = false,
  } = config

  const today = new Date()

  const firstDay = new Date(year, month, 1)
  const lastDay = new Date(year, month + 1, 0)

  const startDiff = (firstDay.getDay() - weekStartsOn + 7) % 7
  const startDate = new Date(firstDay)
  startDate.setDate(startDate.getDate() - startDiff)

  const endOfWeekDay = (weekStartsOn + 6) % 7
  const endDiff = (endOfWeekDay - lastDay.getDay() + 7) % 7
  const endDate = new Date(lastDay)
  endDate.setDate(endDate.getDate() + endDiff)
  if (fixedWeeks) {
    // Six weeks (42 days) from the first rendered day.
    endDate.setTime(new Date(startDate.getFullYear(), startDate.getMonth(), startDate.getDate() + 41).getTime())
  }

  const days: CalendarDay[] = []
  const currentWeekDate = new Date(startDate)

  let rangeStart: Date | null = null
  let rangeEnd: Date | null = null
  if (mode === 'range' && selectedDates.length > 0) {
    rangeStart = selectedDates[0]
    rangeEnd = selectedDates.length > 1 ? selectedDates[1] : null
  }

  while (currentWeekDate <= endDate) {
    const date = new Date(currentWeekDate)
    const isCurrentMonth = date.getMonth() === month
    const isToday = isSameDay(date, today)
    const isDisabledDate = disabled || isDateDisabled(date, minDate, maxDate, disabledDates)

    let isSelected = false
    let isRangeStart = false
    let isRangeEnd = false
    let isInRange = false

    if (mode === 'single') {
      isSelected = selectedDates.length > 0 && isSameDay(date, selectedDates[0])
    } else if (mode === 'multiple') {
      isSelected = selectedDates.some(d => isSameDay(date, d))
    } else if (mode === 'range') {
      if (rangeStart && isSameDay(date, rangeStart)) {
        isRangeStart = true
        isSelected = true
      }
      if (rangeEnd && isSameDay(date, rangeEnd)) {
        isRangeEnd = true
        isSelected = true
      }
      if (rangeStart && rangeEnd && !isRangeStart && !isRangeEnd) {
        const dateTime = date.getTime()
        const startTime = rangeStart.getTime()
        const endTime = rangeEnd.getTime()
        isInRange = dateTime > startTime && dateTime < endTime
      }
    }

    days.push({
      date,
      isCurrentMonth,
      isToday,
      isSelected,
      isDisabled: isDisabledDate,
      isRangeStart,
      isRangeEnd,
      isInRange,
    })

    currentWeekDate.setDate(currentWeekDate.getDate() + 1)
  }

  return days
}

export function getSelectedDatesArray(value: CalendarValue, mode: CalendarMode): Date[] {
  if (!value) {
    return []
  }

  if (mode === 'single') {
    return [value as Date]
  }

  if ((mode === 'multiple' || mode === 'range') && Array.isArray(value)) {
    return value
  }

  return []
}

/** `monthIndex` keeps the ids unique across the grids of a multi-month calendar. */
export function getDayId(index: number, monthIndex = 0): string {
  return monthIndex > 0 ? `calendar-m${monthIndex}-day-${index}` : `calendar-day-${index}`
}

export function getDayAriaLabel(
  day: CalendarDay,
  locale: string = DEFAULT_LOCALE,
  labels?: Partial<UiCalendarLabels>,
): string {
  const dateStr = day.date.toLocaleDateString(locale, {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  })

  const merged = { ...DEFAULT_CALENDAR_LABELS, ...labels }

  const ariaLabels = [
    dateStr,
    day.isToday && (merged.today ?? 'Today'),
    day.isSelected && (merged.selected ?? 'Selected'),
    day.isRangeStart && (merged.rangeStart ?? 'Range start'),
    day.isRangeEnd && (merged.rangeEnd ?? 'Range end'),
    day.isInRange && (merged.inRange ?? 'In range'),
    !day.isCurrentMonth && (merged.outsideMonth ?? 'Outside month'),
    day.isDisabled && (merged.disabled ?? 'Disabled'),
  ].filter(Boolean)

  return ariaLabels.join(', ')
}

// At midday: a date at 00:00 can roll to the previous or next day across a DST change or a UTC conversion.
export function makeSafeDate(year: number, month: number, day = 1): Date {
  const date = new Date(year, month, day)
  date.setHours(12, 0, 0, 0)
  return date
}

/**
 * The value with its dates checked: an empty value as it is, a single date as null when it does not parse, an array
 * without the dates that do not.
 */
export function normalizeCalendarValue(v: CalendarValue): CalendarValue {
  if (!v) {
    return v
  }

  if (v instanceof Date) {
    return toValidDate(v)
  }

  if (Array.isArray(v)) {
    return v.reduce<Date[]>((acc, d) => {
      const date = toValidDate(d)
      if (date) {
        acc.push(date)
      }
      return acc
    }, [])
  }

  return toValidDate(v)
}

/** Takes a Date, a `yyyymmdd` number or string, or anything `new Date()` parses; null when it is not a valid date. */
export function toValidDate(value: unknown): Date | null {
  if (value instanceof Date) {
    return isNaN(value.getTime()) ? null : value
  }

  if (typeof value === 'number' && value.toString().length === 8) {
    const s = value.toString()
    const y = +s.slice(0, 4)
    const m = +s.slice(4, 6) - 1
    const d = +s.slice(6, 8)

    return makeSafeDate(y, m, d)
  }

  if (typeof value === 'string' && /^\d{8}$/.test(value)) {
    const y = +value.slice(0, 4)
    const m = +value.slice(4, 6) - 1
    const d = +value.slice(6, 8)

    return makeSafeDate(y, m, d)
  }

  const date = new Date(value as string | number | Date)

  if (isNaN(date.getTime())) {
    return null
  }

  return makeSafeDate(date.getFullYear(), date.getMonth(), date.getDate())
}
