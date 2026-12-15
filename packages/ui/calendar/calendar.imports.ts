import { UiCalendar }           from './calendar'
import { UiCalendarGrid }       from './calendar-grid'
import { UiCalendarNavigation } from './calendar-navigation'

/** Every part of the calendar component, for a template that uses more than one. */
export const UiCalendarImports = [
  UiCalendar,
  UiCalendarGrid,
  UiCalendarNavigation,
] as const
