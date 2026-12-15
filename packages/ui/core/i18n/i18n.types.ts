export interface UiCalendarLabels {
  today: string
  nextMonth: string
  previousMonth: string
  nextYear: string
  previousYear: string
  chooseMonth?: string
  chooseYear?: string
  selected?: string
  rangeStart?: string
  rangeEnd?: string
  inRange?: string
  outsideMonth?: string
  disabled?: string
}

export type UiDayOfWeek = 0 | 1 | 2 | 3 | 4 | 5 | 6
export type UiWeekStartsOn = UiDayOfWeek

export interface UiCalendarI18n {
  weekStartsOn?: UiDayOfWeek
  labels?: Partial<UiCalendarLabels>
}

export interface UiI18n {
  locale: string
  calendar?: UiCalendarI18n,
  [key: string]: unknown
}
