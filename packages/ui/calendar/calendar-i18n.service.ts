import { Injectable }              from '@angular/core'
import { computed }                from '@angular/core'
import { inject }                  from '@angular/core'
import { signal }                  from '@angular/core'
import { DEFAULT_CALENDAR_I18N }   from '@newt-js/ui/core'
import { DEFAULT_CALENDAR_LABELS } from '@newt-js/ui/core'
import type { UiCalendarI18n }     from '@newt-js/ui/core'
import type { UiCalendarLabels }   from '@newt-js/ui/core'
import type { UiDayOfWeek }        from '@newt-js/ui/core'
import { UiI18nService }           from '@newt-js/ui/core'
import { getPresetLocale }         from '@newt-js/ui/core'
// --------------------------------------------------------
import { makeSafeDate }            from './calendar.utils'

@Injectable({
  providedIn: 'root',
})
export class UiCalendarI18nService {
  private readonly i18n = inject(UiI18nService)

  private readonly globalCalendarData = this.i18n.getLocaleData<UiCalendarI18n>('calendar', DEFAULT_CALENDAR_I18N)

  /** The calendar's own `locale`; when set it wins over UiI18nService's. */
  readonly localeOverride = signal<string | null>(null)

  readonly locale = computed(() => this.localeOverride() || this.i18n.locale())

  private readonly calendarData = computed<UiCalendarI18n>(() => {
    const override = this.localeOverride()
    if (!override) {
      return this.globalCalendarData()
    }
    return getPresetLocale(override)?.calendar ?? DEFAULT_CALENDAR_I18N
  })

  readonly weekStartsOn = computed<UiDayOfWeek>(() => {
    const data = this.calendarData()
    return data?.weekStartsOn ?? DEFAULT_CALENDAR_I18N.weekStartsOn ?? 0
  })

  readonly labels = computed<UiCalendarLabels>(() => {
    const data = this.calendarData()
    return {
      ...DEFAULT_CALENDAR_LABELS,
      ...(data?.labels ?? {}),
    }
  })

  readonly shortMonths = computed(() => this.getMonthNames('short'))
  readonly longMonths = computed(() => this.getMonthNames('long'))
  readonly weekdays = computed(() => this.getWeekdayNames())

  getMonthNames(format: 'short' | 'long' = 'short', locale: string = this.locale()): string[] {
    const formatter = new Intl.DateTimeFormat(locale, { month: format })
    return Array.from({ length: 12 }, (_, i) => {
      const date = makeSafeDate(2024, i, 1)
      return formatter.format(date)
    })
  }

  getWeekdayNames(
    format: 'short' | 'narrow' | 'long' = 'short',
    weekStartsOn: UiDayOfWeek = this.weekStartsOn(),
    locale: string = this.locale(),
  ): string[] {
    const formatter = new Intl.DateTimeFormat(locale, { weekday: format })
    return Array.from({ length: 7 }, (_, i) => {
      const dayIndex = (weekStartsOn + i) % 7
      const date = makeSafeDate(2024, 0, 7 + dayIndex)
      return formatter.format(date).replace(/\.$/, '')
    })
  }

  getWeekStartsOn(): UiDayOfWeek {
    return this.weekStartsOn()
  }

  getLabels(): UiCalendarLabels {
    return this.labels()
  }
}
