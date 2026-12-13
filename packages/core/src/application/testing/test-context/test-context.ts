import type { EmailMessage }       from '../../../domain/email/email-message'
import type { Cluster }            from '../../cluster/cluster'
import { ContextBase }             from '../../context/context-base/context-base'
import type { ContextBaseOptions } from '../../context/context-base/context-base'
import { MemoryEmail }             from '../../email/memory-email/memory-email'
import type { CapturedLines }      from '../../platform/capture-lines/capture-lines'
import { captureLines }            from '../../platform/capture-lines/capture-lines'
import { Platform }                from '../../platform/platform/platform'
import { TestClock }               from '../test-clock/test-clock'

export type TestContextOptions = Omit<ContextBaseOptions, 'platform' | 'clock' | 'email'> & {
  cluster: Cluster
  at?: Date | string
}

export type TestContext = {
  base: ContextBase
  clock: TestClock
  logs: CapturedLines
  /** What sends its emails: none goes out, and `sent` has them all. */
  email: MemoryEmail
  settle(): Promise<void>
  close(): Promise<void>
}

export function testContext({ cluster, at, ...options }: TestContextOptions): TestContext {
  const clock = new TestClock(at)
  const platform = new Platform({ cluster })
  const logs = captureLines(platform)
  const email = new MemoryEmail()
  const base = new ContextBase({ ...options, platform, clock, email })
  return {
    base,
    clock,
    logs,
    email,
    settle: () => base.worker.idle(),
    close: async () => {
      try {
        await Promise.all([base.schedules.stop(), base.worker.stop()])
        await base.close()
      } finally {
        logs.restore()
      }
    },
  }
}

/** The emails a context sent, when it keeps them in memory, as a backend started with `data: 'memory'` does. */
export function sentEmails(base: Pick<ContextBase, 'name' | 'email'>): EmailMessage[] {
  if (!(base.email instanceof MemoryEmail)) {
    throw new Error(`The context '${base.name}' does not keep its emails in memory`)
  }
  return base.email.sent
}
