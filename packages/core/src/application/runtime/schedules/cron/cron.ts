const FIELDS = [
  { name: 'minute', min: 0, max: 59 },
  { name: 'hour', min: 0, max: 23 },
  { name: 'day of month', min: 1, max: 31 },
  { name: 'month', min: 1, max: 12 },
  { name: 'day of week', min: 0, max: 7 },
] as const

type CronField = (typeof FIELDS)[number]

const MINUTE = 60_000
const DAY = 24 * 60 * MINUTE
const SEARCH_DAYS = 366 * 28

export class Cron {

  private constructor(
    readonly expression: string,
    private readonly minutes: Set<number>,
    private readonly hours: Set<number>,
    private readonly days: Set<number>,
    private readonly months: Set<number>,
    private readonly weekdays: Set<number>,
    private readonly eitherDay: boolean,
  ) {}

  static parse(expression: string): Cron {
    const parts = expression.trim().split(/\s+/)
    if (parts.length !== 5) {
      throw new Error(`A cron expression has five fields (minute hour day-of-month month day-of-week): '${expression}' has ${parts.length}`)
    }
    const [minutes, hours, days, months, weekdays] = parts.map((part, i) => fieldValues(part, FIELDS[i]!, expression))
    if (weekdays!.has(7)) {
      weekdays!.add(0)
    }
    return new Cron(expression, minutes!, hours!, days!, months!, weekdays!, !parts[2]!.startsWith('*') && !parts[4]!.startsWith('*'))
  }

  /** The first minute it is due after `time`. */
  next(time: Date): Date {
    return this.dueFrom(Math.floor(time.getTime() / MINUTE) * MINUTE + MINUTE, 1)
  }

  /** The last minute it was due, `time`'s own included. */
  latest(time: Date): Date {
    return this.dueFrom(Math.floor(time.getTime() / MINUTE) * MINUTE, -1)
  }

  /** The minute it is due closest to `at`, `at` included, looking forward or back. */
  private dueFrom(at: number, direction: 1 | -1): Date {
    for (let day = startOfDay(at), days = 0; days < SEARCH_DAYS; day += direction * DAY, days++) {
      const found = this.isDue(day) ? this.minuteOf(day, minute => (minute - at) * direction >= 0, direction) : undefined
      if (found !== undefined) {
        return new Date(found)
      }
    }
    throw new Error(`The cron expression '${this.expression}' is never due`)
  }

  private isDue(day: number): boolean {
    const date = new Date(day)
    if (!this.months.has(date.getUTCMonth() + 1)) {
      return false
    }
    const onDay = this.days.has(date.getUTCDate())
    const onWeekday = this.weekdays.has(date.getUTCDay())
    return this.eitherDay ? onDay || onWeekday : onDay && onWeekday
  }

  private minuteOf(day: number, takes: (minute: number) => boolean, direction: 1 | -1): number | undefined {
    const hours = [...this.hours].sort((a, b) => (a - b) * direction)
    const minutes = [...this.minutes].sort((a, b) => (a - b) * direction)
    for (const hour of hours) {
      for (const minute of minutes) {
        const time = day + hour * 60 * MINUTE + minute * MINUTE
        if (takes(time)) {
          return time
        }
      }
    }
    return undefined
  }
}

/** The values one field of a cron expression takes: numbers, lists, ranges, a star, and steps of each. */
function fieldValues(part: string, field: CronField, expression: string): Set<number> {
  const taken = new Set<number>()
  const wrong = () => new Error(`'${part}' is not a ${field.name} (${field.min}-${field.max}) in the cron expression '${expression}'`)
  const number = (text: string) => {
    if (!/^\d+$/.test(text)) {
      throw wrong()
    }
    const value = Number(text)
    if (value < field.min || value > field.max) {
      throw wrong()
    }
    return value
  }
  for (const item of part.split(',')) {
    const [range, step, ...rest] = item.split('/')
    if (rest.length > 0 || range === undefined) {
      throw wrong()
    }
    const every = step === undefined ? 1 : number(step)
    if (every < 1) {
      throw wrong()
    }
    const [from, to] = range === '*'
      ? [field.min, field.max]
      : range.includes('-')
        ? range.split('-').map(number) as [number, number]
        : [number(range), step === undefined ? number(range) : field.max]
    if (range.split('-').length > 2 || from > to) {
      throw wrong()
    }
    for (let value = from; value <= to; value += every) {
      taken.add(value)
    }
  }
  return taken
}

/** The midnight in UTC of the day a time is in. */
function startOfDay(time: number): number {
  return Math.floor(time / DAY) * DAY
}
