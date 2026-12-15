import type { VariantProps } from 'class-variance-authority'
import { cva }               from 'class-variance-authority'

/**
 * Every size derives from `--cell-size` (a day cell's side) and `--cell-radius`, set on the root: overriding them
 * through `class`, as `[--cell-size:--spacing(12)]`, rescales the whole calendar.
 */
export const calendarVariants = cva(
  'cn-calendar group/calendar',
)

/** Wraps every rendered month. Stacks on small screens and sits side by side from `md` up. */
export const calendarMonthsVariants = cva('cn-calendar-months')

export const calendarMonthVariants = cva('cn-calendar-month')

export const calendarNavVariants = cva('cn-calendar-nav')

/** Layered on top of `buttonVariants`: the arrows are `ui-button`s. */
export const calendarNavButtonVariants = cva('cn-calendar-nav-button select-none aria-disabled:opacity-50')

/** Placeholder that holds an arrow's slot on the months that do not own it. */
export const calendarNavSpacerVariants = cva('cn-calendar-nav-spacer')

export const calendarCaptionVariants = cva('cn-calendar-caption')

export const calendarDropdownsVariants = cva('cn-calendar-dropdowns')

export const calendarCaptionLabelVariants = cva('select-none', {
  variants: {
    layout: {
      label: 'cn-calendar-caption-label-layout-label',
      // In dropdown layout this label is what the user sees of the select beneath it, so it carries the control's
      // height and padding.
      dropdown: 'cn-calendar-caption-label cn-calendar-caption-label-layout-dropdown',
    },
  },
  defaultVariants: {
    layout: 'label',
  },
})

/**
 * An invisible native `<select>` lies on top of the visible label: the browser owns the popup, the label the looks.
 * So the focus ring comes from the select, through `has-[:focus-visible]`.
 */
export const calendarDropdownRootVariants = cva('cn-calendar-dropdown-root')

/** The native select itself: invisible, but on top and still clickable. */
export const calendarDropdownVariants = cva('cn-calendar-dropdown')

export const calendarWeekdaysVariants = cva('cn-calendar-weekdays')

export const calendarWeekdayVariants = cva('cn-calendar-weekday select-none')

export const calendarWeeksVariants = cva('cn-calendar-weeks')

export const calendarWeekVariants = cva('cn-calendar-week')

export const calendarRowVariants = cva('cn-calendar-row')

export const calendarDayVariants = cva(
  'cn-calendar-day group/day select-none',
  {
    variants: {
      selected: {
        true: '',
        false: '',
      },
      today: {
        true: 'cn-calendar-day-today-true',
        false: '',
      },
      rangeStart: {
        true: 'cn-calendar-day-range-start-true',
        false: '',
      },
      rangeMiddle: {
        true: 'cn-calendar-day-range-middle-true',
        false: '',
      },
      rangeEnd: {
        true: 'cn-calendar-day-range-end-true',
        false: '',
      },
    },
    compoundVariants: [
      {
        // A one-day range is a plain selected day: full radius, no rail.
        rangeStart: true,
        rangeEnd: true,
        className: 'rounded-(--cell-radius) bg-transparent after:hidden',
      },
      {
        // Today and selected outside a range: the day button owns the highlight.
        today: true,
        selected: true,
        rangeStart: false,
        rangeMiddle: false,
        rangeEnd: false,
        className: 'bg-transparent',
      },
    ],
    defaultVariants: {
      selected: false,
      today: false,
      rangeStart: false,
      rangeMiddle: false,
      rangeEnd: false,
    },
  },
)

export const calendarDayButtonVariants = cva('cn-calendar-day-button outline-none disabled:pointer-events-none', {
  variants: {
    selected: {
      true: 'cn-calendar-day-button-selected-true',
      false: '',
    },
    rangeStart: {
      true: 'cn-calendar-day-button-range-start-true',
      false: '',
    },
    rangeEnd: {
      true: 'cn-calendar-day-button-range-end-true',
      false: '',
    },
    rangeMiddle: {
      true: 'cn-calendar-day-button-range-middle-true',
      false: '',
    },
    outside: {
      true: 'cn-calendar-day-button-outside-true',
      false: '',
    },
    disabled: {
      true: 'cn-calendar-day-button-disabled-true',
      false: '',
    },
  },
  compoundVariants: [
    {
      // A one-day range renders as a regular selected day.
      rangeStart: true,
      rangeEnd: true,
      className: 'rounded-(--cell-radius) bg-primary text-primary-foreground',
    },
  ],
  defaultVariants: {
    selected: false,
    rangeStart: false,
    rangeEnd: false,
    rangeMiddle: false,
    outside: false,
    disabled: false,
  },
})

export type UiCalendarCaptionLabelLayout = NonNullable<VariantProps<typeof calendarCaptionLabelVariants>['layout']>
