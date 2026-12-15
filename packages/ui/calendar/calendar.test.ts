import { reflectComponentType }  from '@angular/core'
import type { ComponentFixture } from '@angular/core/testing'
import { TestBed }               from '@angular/core/testing'
import { EVENT_MANAGER_PLUGINS } from '@angular/platform-browser'
import { UiEventManagerPlugin }  from '@newt-js/ui/core'
import { UiI18nService }         from '@newt-js/ui/core'
import { provideUiI18n }         from '@newt-js/ui/core'
// --------------------------------------------------------
import { UiCalendar }            from './calendar'
import type { CalendarDay }      from './calendar.types'
import type { CalendarValue }    from './calendar.types'
import { generateCalendarDays }  from './calendar.utils'
import { getDayAriaLabel }       from './calendar.utils'
import { isDateDisabled }        from './calendar.utils'
import { isSameDay }             from './calendar.utils'

describe('UiCalendar', () => {
  let component: UiCalendar
  let fixture: ComponentFixture<UiCalendar>

  beforeEach(async () => {
    jest.spyOn(console, 'warn').mockImplementation(() => undefined)

    await TestBed.configureTestingModule({
      imports: [UiCalendar],
      providers: [
        {
          provide: EVENT_MANAGER_PLUGINS,
          useClass: UiEventManagerPlugin,
          multi: true,
        },
      ],
    }).compileComponents()

    fixture = TestBed.createComponent(UiCalendar)
    component = fixture.componentInstance
    fixture.detectChanges()
  })

  describe('Component Creation', () => {
    it('should create', () => {
      expect(component).toBeTruthy()
    })

    it('should initialize with default values', () => {
      expect(component.class()).toBe('')
      expect(component.value()).toBeNull()
      expect(component.minDate()).toBeNull()
      expect(component.maxDate()).toBeNull()
      expect(component.disabled()).toBe(false)
      expect(component.captionLayout()).toBe('label')
      expect(component.buttonVariant()).toBe('ghost')
      expect(component.showOutsideDays()).toBe(true)
      expect(component.disabledDates()).toEqual([])
      expect(component.numberOfMonths()).toBe(1)
    })
  })

  describe('Design contract', () => {
    it('should be the root itself, so a border is never drawn twice', () => {
      const host = fixture.nativeElement as HTMLElement

      expect(host.getAttribute('data-slot')).toBe('calendar')
      expect(host.querySelector('[data-slot="calendar"]')).toBeNull()
    })

    it('should render without a border and declare the cell CSS variables', () => {
      const host = fixture.nativeElement as HTMLElement

      expect(host.className).toContain('p-2')
      expect(host.className).toContain('w-fit')
      expect(host.className).toContain('[--cell-size:--spacing(7)]')
      expect(host.className).toContain('[--cell-radius:--theme(--radius-md)]')
      expect(host.className).not.toContain('border')
    })

    it('should let the class input override the cell size', () => {
      fixture.componentRef.setInput('class', '[--cell-size:--spacing(12)] rounded-lg border')
      fixture.detectChanges()

      const host = fixture.nativeElement as HTMLElement

      expect(host.className).toContain('[--cell-size:--spacing(12)]')
      expect(host.className).not.toContain('[--cell-size:--spacing(7)]')
      expect(host.className).toContain('border')
    })

    it('should position the navigation over a centered caption', () => {
      const month = (fixture.nativeElement as HTMLElement).querySelector(':scope > div > div')
      const caption = (fixture.nativeElement as HTMLElement).querySelector('[data-slot="calendar-caption"]')

      expect(month?.className).toContain('relative')
      expect(caption?.className).toContain('justify-center')
      expect(caption?.className).toContain('h-(--cell-size)')
    })

    it('should render the caption in English regardless of the browser locale', () => {
      fixture.componentRef.setInput('value', new Date(2024, 7, 15))
      fixture.detectChanges()

      const caption = (fixture.nativeElement as HTMLElement).querySelector('[data-slot="calendar-caption"]')

      expect(caption?.textContent?.trim()).toBe('August 2024')
    })
  })

  describe('Caption layout', () => {
    const layouts = ['label', 'dropdown', 'dropdown-months', 'dropdown-years'] as const

    it.each(layouts)('should render the %s caption layout', layout => {
      fixture.componentRef.setInput('captionLayout', layout)
      fixture.detectChanges()

      const compiled = fixture.nativeElement as HTMLElement
      const expectedSelects = layout === 'label' ? 0 : layout === 'dropdown' ? 2 : 1

      expect(compiled.querySelectorAll('select')).toHaveLength(expectedSelects)
    })
  })

  describe('Outside days', () => {
    it('should keep outside days visible by default', () => {
      const compiled = fixture.nativeElement as HTMLElement
      expect(compiled.querySelectorAll('[role="gridcell"].invisible')).toHaveLength(0)
    })

    it('should hide outside days without dropping their grid cells', () => {
      fixture.componentRef.setInput('value', new Date(2024, 0, 15))
      fixture.componentRef.setInput('showOutsideDays', false)
      fixture.detectChanges()

      const compiled = fixture.nativeElement as HTMLElement
      const cells = compiled.querySelectorAll('[role="gridcell"]')
      const hidden = compiled.querySelectorAll('[role="gridcell"].invisible')

      expect(cells.length % 7).toBe(0)
      expect(hidden.length).toBeGreaterThan(0)
      expect(hidden.length).toBeLessThan(cells.length)
    })
  })

  describe('Disabled dates', () => {
    it('should disable the individual days listed in disabledDates', () => {
      fixture.componentRef.setInput('value', new Date(2024, 0, 15))
      fixture.componentRef.setInput('disabledDates', [new Date(2024, 0, 10), new Date(2024, 0, 11)])
      fixture.detectChanges()

      const compiled = fixture.nativeElement as HTMLElement
      const disabled = [...compiled.querySelectorAll('[role="gridcell"][data-disabled="true"]')]

      expect(disabled).toHaveLength(2)
      expect(disabled.map(cell => cell.querySelector('button')?.textContent?.trim())).toEqual(['10', '11'])
      expect(disabled.every(cell => cell.querySelector('button')?.hasAttribute('disabled'))).toBe(true)
    })

    it('should keep the disabled days in the grid', () => {
      fixture.componentRef.setInput('value', new Date(2024, 0, 15))
      fixture.detectChanges()
      const before = (fixture.nativeElement as HTMLElement).querySelectorAll('[role="gridcell"]').length

      fixture.componentRef.setInput('disabledDates', [new Date(2024, 0, 10)])
      fixture.detectChanges()
      const after = (fixture.nativeElement as HTMLElement).querySelectorAll('[role="gridcell"]').length

      expect(after).toBe(before)
    })
  })

  describe('Multiple months', () => {
    it('should render one grid per month', () => {
      fixture.componentRef.setInput('value', new Date(2024, 0, 15))
      fixture.componentRef.setInput('numberOfMonths', 2)
      fixture.detectChanges()

      const compiled = fixture.nativeElement as HTMLElement
      const captions = [...compiled.querySelectorAll('[data-slot="calendar-caption"]')]

      expect(compiled.querySelectorAll('[role="grid"]')).toHaveLength(2)
      expect(captions.map(caption => caption.textContent?.trim())).toEqual(['January 2024', 'February 2024'])
    })

    it('should keep the day ids unique across months', () => {
      fixture.componentRef.setInput('numberOfMonths', 2)
      fixture.detectChanges()

      const ids = [...(fixture.nativeElement as HTMLElement).querySelectorAll('[role="gridcell"] button')].map(
        button => button.id,
      )

      expect(new Set(ids).size).toBe(ids.length)
    })

    it('should give the first month the previous arrow and the last one the next arrow', () => {
      fixture.componentRef.setInput('numberOfMonths', 2)
      fixture.detectChanges()

      const compiled = fixture.nativeElement as HTMLElement

      expect(compiled.querySelectorAll('[aria-label="Previous month"]')).toHaveLength(1)
      expect(compiled.querySelectorAll('[aria-label="Next month"]')).toHaveLength(1)
    })

    it('should rebase the navigation when the caption of a later month changes', () => {
      fixture.componentRef.setInput('value', new Date(2024, 0, 15))
      fixture.componentRef.setInput('numberOfMonths', 2)
      fixture.detectChanges()

      // Picking May on the second caption must pull the first month back to April.
      component['onMonthChange']('4', 1)
      fixture.detectChanges()

      const captions = [...(fixture.nativeElement as HTMLElement).querySelectorAll('[data-slot="calendar-caption"]')]

      expect(component['currentMonthValue']()).toBe('3')
      expect(captions.map(caption => caption.textContent?.trim())).toEqual(['April 2024', 'May 2024'])
    })

    it('should rebase the year the same way', () => {
      fixture.componentRef.setInput('value', new Date(2024, 11, 15))
      fixture.componentRef.setInput('numberOfMonths', 2)
      fixture.detectChanges()

      // The second caption reads "January 2025"; moving it to 2026 keeps December before it.
      component['onYearChange']('2026', 1)
      fixture.detectChanges()

      const captions = [...(fixture.nativeElement as HTMLElement).querySelectorAll('[data-slot="calendar-caption"]')]

      expect(captions.map(caption => caption.textContent?.trim())).toEqual(['December 2025', 'January 2026'])
    })
  })

  describe('Week numbers and fixed weeks', () => {
    it('adds a leading week-number column when showWeekNumbers is set', () => {
      fixture.componentRef.setInput('value', new Date(2026, 1, 3))
      fixture.componentRef.setInput('showWeekNumbers', true)
      fixture.detectChanges()

      const host = fixture.nativeElement as HTMLElement
      const numbers = Array.from(host.querySelectorAll('[role="rowheader"]')).map(cell => cell.textContent?.trim())
      expect(numbers).toEqual(['06', '07', '08', '09'])
    })

    it('renders no week numbers by default', () => {
      fixture.componentRef.setInput('value', new Date(2026, 1, 3))
      fixture.detectChanges()

      expect((fixture.nativeElement as HTMLElement).querySelectorAll('[role="rowheader"]')).toHaveLength(0)
    })

    it('always renders six weeks when fixedWeeks is set', () => {
      fixture.componentRef.setInput('value', new Date(2026, 1, 3))
      fixture.componentRef.setInput('fixedWeeks', true)
      fixture.detectChanges()

      expect(component['calendarDays']()).toHaveLength(42)
    })
  })

  describe('Button variant', () => {
    it('should forward buttonVariant to the navigation arrows', () => {
      fixture.componentRef.setInput('buttonVariant', 'outline')
      fixture.detectChanges()

      const compiled = fixture.nativeElement as HTMLElement
      const previous = compiled.querySelector('[aria-label="Previous month"]')
      const next = compiled.querySelector('[aria-label="Next month"]')

      expect(previous).toHaveAttribute('data-variant', 'outline')
      expect(next).toHaveAttribute('data-variant', 'outline')
    })
  })

  describe('Date Selection', () => {
    it('should emit valueChange when a date is selected', () => {
      const testDate = new Date(2024, 0, 15)
      let emittedDate: CalendarValue | undefined

      component.valueChange.subscribe(date => {
        emittedDate = date
      })

      component['onDateSelect']({ date: testDate, index: 0 })

      expect(emittedDate).toEqual(testDate)
    })

    it('should not select date when component is disabled', () => {
      fixture.componentRef.setInput('disabled', true)

      const testDate = new Date(2024, 0, 15)
      let emittedDate: CalendarValue | undefined

      component.valueChange.subscribe(date => {
        emittedDate = date
      })

      component['onDateSelect']({ date: testDate, index: 0 })

      expect(emittedDate).toBeUndefined()
    })

    it('should keep a form disable through a change of the disabled input, and emit nothing for it', () => {
      const emitted: CalendarValue[] = []
      component.valueChange.subscribe(value => emitted.push(value))

      component.setDisabledState(true)
      fixture.componentRef.setInput('disabled', true)
      fixture.componentRef.setInput('disabled', false)
      fixture.detectChanges()

      component['onDateSelect']({ date: new Date(2024, 0, 15), index: 0 })

      expect(component['isDisabled']()).toBe(true)
      expect(emitted).toEqual([])
      expect(reflectComponentType(UiCalendar)?.outputs.map(output => output.propName)).not.toContain('disabledChange')
    })

    it('should emit nothing on a form write, and valueChange once on a pick', () => {
      const emitted: CalendarValue[] = []
      component.valueChange.subscribe(value => emitted.push(value))

      component.writeValue(new Date(2024, 0, 1))
      fixture.detectChanges()
      expect(emitted).toEqual([])

      component['onDateSelect']({ date: new Date(2024, 0, 15), index: 0 })
      expect(emitted).toEqual([new Date(2024, 0, 15)])
    })
  })

  describe('Navigation', () => {
    it('should navigate to previous month', () => {
      const initialDate = new Date(2024, 5, 1) // June 2024
      fixture.componentRef.setInput('value', initialDate)

      component['previousMonth']()

      expect(component['currentMonthValue']()).toBe('4') // May
      expect(component['currentYearValue']()).toBe('2024')
    })

    it('should navigate to next month', () => {
      const initialDate = new Date(2024, 5, 1) // June 2024
      fixture.componentRef.setInput('value', initialDate)

      component['nextMonth']()

      expect(component['currentMonthValue']()).toBe('6') // July
      expect(component['currentYearValue']()).toBe('2024')
    })
  })

  describe('Month and Year Selection', () => {
    it('should change month when valid month index is provided', () => {
      const initialDate = new Date(2024, 5, 1) // June 2024
      fixture.componentRef.setInput('value', initialDate)

      component['onMonthChange']('2') // March

      expect(component['currentMonthValue']()).toBe('2')
      expect(component['currentYearValue']()).toBe('2024')
    })

    it('should not change month when invalid month index is provided', () => {
      const initialDate = new Date(2024, 5, 1) // June 2024
      fixture.componentRef.setInput('value', initialDate)

      const beforeMonth = component['currentMonthValue']()

      component['onMonthChange']('invalid')
      component['onMonthChange']('12')
      component['onMonthChange']('')

      expect(component['currentMonthValue']()).toBe(beforeMonth)
    })

    it('should change year when valid year is provided', () => {
      const initialDate = new Date(2024, 5, 1) // June 2024
      fixture.componentRef.setInput('value', initialDate)

      component['onYearChange']('2025')

      expect(component['currentYearValue']()).toBe('2025')
      expect(component['currentMonthValue']()).toBe('5') // June
    })

    it('should not change year when invalid year is provided', () => {
      const initialDate = new Date(2024, 5, 1) // June 2024
      fixture.componentRef.setInput('value', initialDate)

      component['onYearChange']('invalid')
      component['onYearChange']('1899')
      component['onYearChange']('2101')
      component['onYearChange']('')

      expect(component['currentYearValue']()).toBe('2024')
    })
  })

  describe('Calendar Days Generation', () => {
    it('should generate calendar days for current month', () => {
      const date = new Date(2024, 0, 1) // January 2024
      fixture.componentRef.setInput('value', date)

      const calendarDays = component['calendarDays']()
      expect(calendarDays.length).toBeGreaterThan(0)

      const hasCurrentMonth = calendarDays.some(day => day.isCurrentMonth)
      expect(hasCurrentMonth).toBe(true)
    })

    it('should mark today correctly', () => {
      const today = new Date()
      fixture.componentRef.setInput('value', new Date(today.getFullYear(), today.getMonth(), 1))

      const calendarDays = component['calendarDays']()
      const todayDay = calendarDays.find(day => day.isToday)

      expect(todayDay).toBeDefined()
      if (todayDay) {
        expect(todayDay.date.getDate()).toBe(today.getDate())
      }
    })

    it('should mark selected date correctly', () => {
      const selectedDate = new Date(2024, 0, 15)
      fixture.componentRef.setInput('value', selectedDate)

      const calendarDays = component['calendarDays']()
      const selectedDay = calendarDays.find(day => day.isSelected)

      expect(selectedDay).toBeDefined()
      if (selectedDay) {
        expect(selectedDay.date.getDate()).toBe(15)
      }
    })
  })

  describe('Focus Management', () => {
    it('should reset navigation to current value on reset', () => {
      const testDate = new Date(2024, 5, 15)
      fixture.componentRef.setInput('value', testDate)

      component['previousMonth']()
      component.resetNavigation()

      expect(component['currentDate']().getTime()).toEqual(testDate.getTime())
    })
  })

  describe('Internationalization (i18n)', () => {
    it('renders default en-US calendar headers and labels when no DI provider is specified', () => {
      fixture.componentRef.setInput('value', new Date(2024, 7, 15))
      fixture.detectChanges()

      const host = fixture.nativeElement as HTMLElement
      const caption = host.querySelector('[data-slot="calendar-caption"]')
      expect(caption?.textContent?.trim()).toBe('August 2024')

      const prevButton = host.querySelector('ui-calendar-navigation button')
      expect(prevButton?.getAttribute('aria-label')).toBe('Previous month')

      const firstGridDay = component['calendarDays']()[0]
      expect(firstGridDay.date.getDay()).toBe(0)

      const columnHeaders = host.querySelectorAll('[role="columnheader"]')
      expect(columnHeaders[0].textContent?.trim()).toBe('Su')
    })

    describe('with DI provideUiI18n', () => {
      let diFixture: ComponentFixture<UiCalendar>
      let diComponent: UiCalendar
      let i18nService: UiI18nService

      beforeEach(async () => {
        await TestBed.resetTestingModule()
        await TestBed.configureTestingModule({
          imports: [UiCalendar],
          providers: [
            provideUiI18n('fr-FR'),
            {
              provide: EVENT_MANAGER_PLUGINS,
              useClass: UiEventManagerPlugin,
              multi: true,
            },
          ],
        }).compileComponents()

        diFixture = TestBed.createComponent(UiCalendar)
        diComponent = diFixture.componentInstance
        i18nService = TestBed.inject(UiI18nService)
        diFixture.detectChanges()
      })

      it('aligns calendar days grid to Monday (weekStartsOn = 1) from DI', () => {
        diFixture.componentRef.setInput('value', new Date(2024, 9, 15))
        diFixture.detectChanges()

        const firstGridDay = diComponent['calendarDays']()[0]
        expect(firstGridDay.date.getDay()).toBe(1)
      })

      it('renders localized labels and month names in child navigation and grid', () => {
        diFixture.componentRef.setInput('value', new Date(2024, 7, 15))
        diFixture.detectChanges()

        const host = diFixture.nativeElement as HTMLElement
        const caption = host.querySelector('[data-slot="calendar-caption"]')
        expect(caption?.textContent?.trim()).toBe('août 2024')

        const prevButton = host.querySelector('ui-calendar-navigation button')
        expect(prevButton?.getAttribute('aria-label')).toBe('Mois précédent')

        const columnHeaders = host.querySelectorAll('[role="columnheader"]')
        expect(columnHeaders).toHaveLength(7)
        expect(columnHeaders[0].textContent?.trim()).toBe('lu')
        expect(columnHeaders[0].getAttribute('aria-label')).toMatch(/^lun/)
      })

      it('reactively updates when UiI18nService locale changes', () => {
        diFixture.componentRef.setInput('value', new Date(2024, 7, 15))
        diFixture.detectChanges()

        const host = diFixture.nativeElement as HTMLElement
        expect(host.querySelector('[data-slot="calendar-caption"]')?.textContent?.trim()).toBe('août 2024')

        i18nService.setLocale('es-ES')
        diFixture.detectChanges()

        expect(host.querySelector('[data-slot="calendar-caption"]')?.textContent?.trim()).toBe('agosto 2024')
        const prevButton = host.querySelector('ui-calendar-navigation button')
        expect(prevButton?.getAttribute('aria-label')).toBe('Mes anterior')
      })
    })
  })
})

describe('UiCalendar locale', () => {
  let fixture: ComponentFixture<UiCalendar>

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [UiCalendar],
      providers: [{ provide: EVENT_MANAGER_PLUGINS, useClass: UiEventManagerPlugin, multi: true }],
    }).compileComponents()

    fixture = TestBed.createComponent(UiCalendar)
    fixture.componentRef.setInput('value', new Date(2024, 7, 15))
  })

  it('renders month and weekday names in the given locale without touching the app locale', () => {
    fixture.componentRef.setInput('locale', 'ar')
    fixture.detectChanges()

    const host = fixture.nativeElement as HTMLElement
    const caption = host.querySelector('[data-slot="calendar-caption"]')?.textContent?.trim()
    expect(caption).toBe(`${new Intl.DateTimeFormat('ar', { month: 'long' }).format(new Date(2024, 7, 15))} 2024`)
    expect(host.querySelector('[role="columnheader"]')?.textContent?.trim()).not.toBe('Sun')
    expect(TestBed.inject(UiI18nService).locale()).toBe('en-US')
  })

  it('falls back to the application locale when locale is not set', () => {
    fixture.detectChanges()
    const caption = (fixture.nativeElement as HTMLElement).querySelector('[data-slot="calendar-caption"]')
    expect(caption?.textContent?.trim()).toBe('August 2024')
  })
})

describe('Calendar Utility Functions', () => {
  describe('isSameDay', () => {
    it('should correctly identify same day', () => {
      const date1 = new Date(2024, 5, 15, 10, 30)
      const date2 = new Date(2024, 5, 15, 14, 45)
      const date3 = new Date(2024, 5, 16, 10, 30)

      expect(isSameDay(date1, date2)).toBe(true)
      expect(isSameDay(date1, date3)).toBe(false)
    })
  })

  describe('isDateDisabled', () => {
    it('should correctly identify disabled dates', () => {
      const minDate = new Date(2024, 0, 10)
      const maxDate = new Date(2024, 0, 20)
      const testDate1 = new Date(2024, 0, 5) // Before min
      const testDate2 = new Date(2024, 0, 15) // Within range
      const testDate3 = new Date(2024, 0, 25) // After max

      expect(isDateDisabled(testDate1, minDate, maxDate)).toBe(true)
      expect(isDateDisabled(testDate2, minDate, maxDate)).toBe(false)
      expect(isDateDisabled(testDate3, minDate, maxDate)).toBe(true)
    })

    it('should disable the days listed in disabledDates, ignoring their time', () => {
      const disabledDates = [new Date(2024, 0, 15, 8, 30)]

      expect(isDateDisabled(new Date(2024, 0, 15), null, null, disabledDates)).toBe(true)
      expect(isDateDisabled(new Date(2024, 0, 16), null, null, disabledDates)).toBe(false)
      expect(isDateDisabled(new Date(2024, 0, 15), null, null, [])).toBe(false)
    })

    it('should handle null min/max dates', () => {
      const testDate = new Date(2024, 0, 15)

      expect(isDateDisabled(testDate, null, null)).toBe(false)
    })
  })

  describe('getDayAriaLabel', () => {
    it('should generate correct aria label for regular day', () => {
      const day: CalendarDay = {
        date: new Date(2024, 0, 15),
        isCurrentMonth: true,
        isToday: false,
        isSelected: false,
        isDisabled: false,
      }

      const ariaLabel = getDayAriaLabel(day)
      expect(ariaLabel).toContain('Monday, January 15, 2024')
    })

    it('should generate correct aria label for today', () => {
      const today = new Date()
      const day: CalendarDay = {
        date: today,
        isCurrentMonth: true,
        isToday: true,
        isSelected: false,
        isDisabled: false,
      }

      const ariaLabel = getDayAriaLabel(day)
      expect(ariaLabel).toContain('Today')
    })

    it('should generate correct aria label for selected day', () => {
      const day: CalendarDay = {
        date: new Date(2024, 0, 15),
        isCurrentMonth: true,
        isToday: false,
        isSelected: true,
        isDisabled: false,
      }

      const ariaLabel = getDayAriaLabel(day)
      expect(ariaLabel).toContain('Selected')
    })

    it('should generate correct aria label for outside month day', () => {
      const day: CalendarDay = {
        date: new Date(2024, 0, 31),
        isCurrentMonth: false,
        isToday: false,
        isSelected: false,
        isDisabled: false,
      }

      const ariaLabel = getDayAriaLabel(day)
      expect(ariaLabel).toContain('Outside month')
    })

    it('should generate correct aria label for disabled day', () => {
      const day: CalendarDay = {
        date: new Date(2024, 0, 15),
        isCurrentMonth: true,
        isToday: false,
        isSelected: false,
        isDisabled: true,
      }

      const ariaLabel = getDayAriaLabel(day)
      expect(ariaLabel).toContain('Disabled')
    })
  })

  describe('generateCalendarDays', () => {
    it('should generate calendar days with correct structure', () => {
      const days = generateCalendarDays({
        year: 2024,
        month: 0, // January
        mode: 'single',
        selectedDates: [],
        minDate: null,
        maxDate: null,
        disabled: false,
      })

      expect(days.length).toBeGreaterThan(0)
      expect(days[0]).toHaveProperty('date')
      expect(days[0]).toHaveProperty('isCurrentMonth')
      expect(days[0]).toHaveProperty('isToday')
      expect(days[0]).toHaveProperty('isSelected')
      expect(days[0]).toHaveProperty('isDisabled')
    })

    it('should mark selected dates in single mode', () => {
      const selectedDate = new Date(2024, 0, 15)
      const days = generateCalendarDays({
        year: 2024,
        month: 0,
        mode: 'single',
        selectedDates: [selectedDate],
        minDate: null,
        maxDate: null,
        disabled: false,
      })

      const selectedDay = days.find(day => isSameDay(day.date, selectedDate))
      expect(selectedDay?.isSelected).toBe(true)
    })

    it('should mark multiple selected dates in multiple mode', () => {
      const selectedDates = [new Date(2024, 0, 15), new Date(2024, 0, 20)]
      const days = generateCalendarDays({
        year: 2024,
        month: 0,
        mode: 'multiple',
        selectedDates,
        minDate: null,
        maxDate: null,
        disabled: false,
      })

      const selectedDays = days.filter(day => day.isSelected)
      expect(selectedDays.length).toBe(2)
    })

    it('should mark range correctly in range mode', () => {
      const selectedDates = [new Date(2024, 0, 10), new Date(2024, 0, 20)]
      const days = generateCalendarDays({
        year: 2024,
        month: 0,
        mode: 'range',
        selectedDates,
        minDate: null,
        maxDate: null,
        disabled: false,
      })

      const rangeStart = days.find(day => isSameDay(day.date, selectedDates[0]))
      const rangeEnd = days.find(day => isSameDay(day.date, selectedDates[1]))
      const inRange = days.filter(day => day.isInRange)

      expect(rangeStart?.isRangeStart).toBe(true)
      expect(rangeEnd?.isRangeEnd).toBe(true)
      expect(inRange.length).toBeGreaterThan(0)
    })
  })
})
