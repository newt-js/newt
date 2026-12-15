import { DatePipe }                     from '@angular/common'
import { ChangeDetectionStrategy }      from '@angular/core'
import { Component }                    from '@angular/core'
import type { TemplateRef }             from '@angular/core'
import { ViewEncapsulation }            from '@angular/core'
import { booleanAttribute }             from '@angular/core'
import { computed }                     from '@angular/core'
import { forwardRef }                   from '@angular/core'
import { inject }                       from '@angular/core'
import { input }                        from '@angular/core'
import { linkedSignal }                 from '@angular/core'
import { numberAttribute }              from '@angular/core'
import { output }                       from '@angular/core'
import { signal }                       from '@angular/core'
import { viewChild }                    from '@angular/core'
import type { ControlValueAccessor }    from '@angular/forms'
import { NG_VALUE_ACCESSOR }            from '@angular/forms'
import { UiButton }                     from '@newt-js/ui/button'
import type { UiButtonVariant }         from '@newt-js/ui/button'
import type { CalendarMode }            from '@newt-js/ui/calendar'
import type { CalendarValue }           from '@newt-js/ui/calendar'
import { UiCalendar }                   from '@newt-js/ui/calendar'
import type { UiCalendarCaptionLayout } from '@newt-js/ui/calendar'
import { normalizeCalendarValue }       from '@newt-js/ui/calendar'
import { mergeClasses }                 from '@newt-js/ui/core'
import { noopFn }                       from '@newt-js/ui/core'
import { UiPopover }                    from '@newt-js/ui/popover'
import type { UiPopoverAlign }          from '@newt-js/ui/popover'
import { UiPopoverContent }             from '@newt-js/ui/popover'
import { NgIcon }                       from '@ng-icons/core'
import { provideIcons }                 from '@ng-icons/core'
import { lucideCalendar }               from '@ng-icons/lucide'
import { lucideChevronDown }            from '@ng-icons/lucide'
import type { ClassValue }              from 'clsx'
// --------------------------------------------------------
import type { UiDatePickerIcon }        from './date-picker.variants'
import type { UiDatePickerSize }        from './date-picker.variants'
import { datePickerTriggerVariants }    from './date-picker.variants'
import { datePickerVariants }           from './date-picker.variants'

/** Separates the two ends of a range in the trigger label. */
const RANGE_SEPARATOR = ' - '

@Component({
  selector: 'ui-date-picker, [ui-date-picker]',
  imports: [NgIcon, UiButton, UiCalendar, UiPopoverContent, UiPopover],
  template: `
    <button
      ui-button
      type="button"
      [attr.id]="inputId() || null"
      [variant]="variant()"
      [size]="size()"
      [disabled]="isDisabled()"
      [class]="triggerClasses()"
      [attr.data-empty]="isEmpty() ? 'true' : null"
      [attr.aria-label]="inputId() ? null : 'Choose date'"
      [uiPopover]="calendarTemplate"
      #popoverDirective="uiPopover"
      trigger="click"
      [align]="align()"
      (openChange)="onPopoverOpenChange($event)"
      (blur)="onTriggerBlur()"
    >
      @if (icon() === 'calendar') {
        <ng-icon name="lucideCalendar" class="size-4!" data-icon="inline-start" />
      }
      <span class="min-w-0 truncate">{{ displayText() }}</span>
      @if (icon() === 'chevron') {
        <ng-icon name="lucideChevronDown" class="size-4!" data-icon="inline-end" />
      }
    </button>

    <ng-template #calendarTemplate>
      <ui-popover-content aria-label="Choose date" class="w-auto overflow-hidden p-0">
        <!-- The popover content is p-0, so the calendar's own p-2 provides the padding. -->
        <ui-calendar
          #calendar
          [mode]="mode()"
          [captionLayout]="captionLayout()"
          [numberOfMonths]="numberOfMonths()"
          [locale]="locale()"
          [disabledDates]="disabledDates()"
          [showOutsideDays]="showOutsideDays()"
          [value]="current()"
          [minDate]="minDate()"
          [maxDate]="maxDate()"
          [disabled]="isDisabled()"
          (valueChange)="onCalendarValueChange($event)"
        />
      </ui-popover-content>
    </ng-template>
  `,
  providers: [
    DatePipe,
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => UiDatePicker),
      multi: true,
    },
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  viewProviders: [provideIcons({ lucideCalendar, lucideChevronDown })],
  host: {
    'data-slot': 'date-picker',
    '[class]': 'classes()',
    '[attr.data-empty]': "isEmpty() ? 'true' : null",
  },
  exportAs: 'uiDatePicker',
})
export class UiDatePicker implements ControlValueAccessor {
  private readonly datePipe = inject(DatePipe)

  readonly calendarTemplate = viewChild.required<TemplateRef<unknown>>('calendarTemplate')
  readonly popoverDirective = viewChild.required<UiPopover>('popoverDirective')
  /** Only resolves while the popover is open — the calendar lives in a lazily rendered template. */
  readonly calendar = viewChild<UiCalendar>('calendar')

  readonly class = input<ClassValue>('')
  /** Applied to the trigger button, so a `<label for="…">` points at something focusable. */
  readonly inputId = input<string>('')
  readonly variant = input<UiButtonVariant>('outline')
  readonly size = input<UiDatePickerSize>('default')
  readonly icon = input<UiDatePickerIcon>('chevron')
  readonly value = input<CalendarValue>(null)
  readonly placeholder = input<string>('Pick a date')
  readonly format = input<string>('MMMM d, yyyy')
  readonly mode = input<CalendarMode>('single')
  readonly captionLayout = input<UiCalendarCaptionLayout>('label')
  readonly numberOfMonths = input(1, { transform: numberAttribute })
  readonly disabledDates = input<Date[]>([])
  readonly showOutsideDays = input(true, { transform: booleanAttribute })
  /**
   * BCP 47 locale for the calendar and the trigger label (for example `ar`, `he`, `fr-FR`).
   * Falls back to the application locale.
   */
  readonly locale = input<string | undefined>(undefined)
  readonly align = input<UiPopoverAlign>('start')
  readonly minDate = input<Date | null>(null)
  readonly maxDate = input<Date | null>(null)
  readonly disabled = input(false, { transform: booleanAttribute })

  readonly valueChange = output<CalendarValue>()

  /** Follows `value`; a form writes here, so its writes emit nothing. */
  protected readonly current = linkedSignal(() => this.value())

  private onChange: (value: CalendarValue) => void = noopFn
  private onTouched: () => void = noopFn
  private readonly disabledByForm = signal(false)
  protected readonly isDisabled = computed(() => this.disabled() || this.disabledByForm())
  private readonly isOpen = signal(false)

  protected readonly classes = computed(() => mergeClasses(datePickerVariants(), this.class()))

  protected readonly triggerClasses = computed(() => datePickerTriggerVariants({ icon: this.icon() }))

  /** The value flattened to a list, whatever the mode — empty when nothing is selected. */
  private readonly selectedDates = computed(() => {
    const value = normalizeCalendarValue(this.current())
    if (!value) {
      return []
    }
    return Array.isArray(value) ? value : [value]
  })

  protected readonly isEmpty = computed(() => this.selectedDates().length === 0)

  protected readonly displayText = computed(() => {
    const dates = this.selectedDates()
    if (!dates.length) {
      return this.placeholder()
    }

    const format = this.format()
    if (this.mode() === 'range') {
      const [from, to] = dates
      return to
        ? `${this.formatDate(from, format)}${RANGE_SEPARATOR}${this.formatDate(to, format)}`
        : this.formatDate(from, format)
    }

    return dates.map(date => this.formatDate(date, format)).join(', ')
  })

  protected onCalendarValueChange(value: CalendarValue): void {
    this.current.set(value)
    this.valueChange.emit(value)
    this.onChange(value)

    if (this.shouldCloseOnSelect(value)) {
      this.popoverDirective().hide()
    }
  }

  /** Single mode closes on pick, range once both ends are set, multiple stays open. */
  private shouldCloseOnSelect(value: CalendarValue): boolean {
    switch (this.mode()) {
      case 'single':
        return value !== null
      case 'range':
        return Array.isArray(value) && value.length >= 2
      default:
        return false
    }
  }

  /** Touched when the picker loses focus: the trigger's blur while closed, or the popover closing. */
  protected onTriggerBlur(): void {
    if (!this.isOpen()) {
      this.onTouched()
    }
  }

  protected onPopoverOpenChange(open: boolean): void {
    this.isOpen.set(open)
    if (!open) {
      this.onTouched()
      return
    }

    // The calendar is only created once the popover renders, hence the deferral.
    setTimeout(() => this.calendar()?.resetNavigation())
  }

  private formatDate(date: Date, format: string): string {
    const locale = this.locale()
    if (!locale) {
      return this.datePipe.transform(date, format) ?? ''
    }

    try {
      return this.datePipe.transform(date, format, undefined, locale) ?? ''
    } catch {
      // Angular only formats locales whose data was registered with registerLocaleData; Intl covers the rest.
      return new Intl.DateTimeFormat(locale, { dateStyle: 'long' }).format(date)
    }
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
