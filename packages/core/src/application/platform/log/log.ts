import { now }               from '../../../domain/clock/clock'
import { useCaseChainScope } from '../../../domain/use-case/use-case-runner/use-case-runner'
import { platformScope }     from '../platform-scope/platform-scope'

export type LogLevel = 'debug' | 'info' | 'warn' | 'error'

export type LogFields = Record<string, unknown>

export type LogLine = {
  at: string
  level: LogLevel
  message: string
  fields: LogFields
  context: string | null
}

export interface Logger {
  write(line: LogLine): void
}

/** Where lines go: a platform's logger, or the one outside any platform. */
export type LogTarget = {
  readonly logger: Logger
  useLogger(logger: Logger): void
}

export class ConsoleLogger implements Logger {

  constructor(private readonly options: { debug?: boolean } = {}) {}

  write(line: LogLine): void {
    if (line.level === 'debug' && !this.options.debug) return
    const text = `${line.at} ${line.level.toUpperCase()}${line.context ? ` [${line.context}]` : ''} ${line.message}`
    const fields = Object.keys(line.fields).length > 0 ? [line.fields] : []
    if (line.level === 'error') {
      console.error(text, ...fields)
    } else if (line.level === 'warn') {
      console.warn(text, ...fields)
    } else {
      console.log(text, ...fields)
    }
  }
}

let unscoped: Logger = new ConsoleLogger()

/** The logger of the lines written outside any platform: the console's, unless told another. */
export const unscopedLogs: LogTarget = {
  get logger() {
    return unscoped
  },
  useLogger(logger) {
    unscoped = logger
  },
}

export function setLogger(logger: Logger): void {
  unscopedLogs.useLogger(logger)
}

let writing = false

/**
 * A line to the logger of the platform in scope, or to the one outside any, stamped by the clock in scope, or by the
 * real time when that cannot tell. A line written while the logger writes another, or one the logger cannot write,
 * goes to the console: logging costs the caller nothing.
 */
function write(level: LogLevel, message: string, fields: LogFields = {}): void {
  if (writing) {
    console.error(`[log] a line (${level}) written while the logger wrote another: ${message}`, fields)
    return
  }
  const { logger } = platformScope.get() ?? unscopedLogs
  writing = true
  try {
    logger.write({ at: stamp(), level, message, fields, context: useCaseChainScope.get()?.current.context || null })
  } catch (error) {
    console.error('[log] a line could not be written:', error)
  } finally {
    writing = false
  }
}

function stamp(): string {
  try {
    return now().toISOString()
  } catch {
    return new Date().toISOString()
  }
}

export const log = {
  debug: (message: string, fields?: LogFields) => write('debug', message, fields),
  info: (message: string, fields?: LogFields) => write('info', message, fields),
  warn: (message: string, fields?: LogFields) => write('warn', message, fields),
  error: (message: string, fields?: LogFields) => write('error', message, fields),
}

export type CapturedLines = {
  lines: LogLine[]
  said(level: LogLevel): string[]
  
  restore(): void
}

export function captureLines(target: LogTarget = unscopedLogs): CapturedLines {
  const lines: LogLine[] = []
  const messages: Record<LogLevel, string[]> = { debug: [], info: [], warn: [], error: [] }
  const before = target.logger
  target.useLogger({
    write: line => {
      lines.push(line)
      messages[line.level].push(line.message)
    },
  })
  return { lines, said: level => messages[level], restore: () => target.useLogger(before) }
}

export async function linesOf(fn: () => unknown, target: LogTarget = unscopedLogs): Promise<LogLine[]> {
  const { lines, restore } = captureLines(target)
  try {
    await fn()
  } finally {
    restore()
  }
  return lines
}
