import { Entity }                        from '@newt-js/core'
import type { EntityInput }              from '@newt-js/core'
import type { Resolved }                 from '@newt-js/core'
import { plain }                         from '@newt-js/core'
import type { z }                        from 'zod'
// --------------------------------------------------------
import type { ApplicationDTO }           from '../application'
import type { UserDTO }                  from '../user'
import type { SignInStep }               from './attributes/sign-in-step'
import type { UserId }                   from './attributes/user-id'
import { SignInAttempt_Completed }       from './events/sign-in-attempt-completed'
import { SignInAttempt_Updated }         from './events/sign-in-attempt-updated'
import type { SignInAttemptDTO }         from './sign-in-attempt.contract'
import type { SignInAttemptReferences }  from './sign-in-attempt.contract'
import type { SignInAttemptStartOutput } from './sign-in-attempt.contract'
import { SignInAttemptFields }           from './sign-in-attempt.fields'

/** How long one has to finish signing in. */
const LIFETIME_MS = 10 * 60 * 1000
/** Wrong answers an attempt takes before it locks: then, start again. */
const MOST_FAILED_TRIES = 5

export class SignInAttempt extends Entity<typeof SignInAttemptFields, typeof SignInAttemptFields, SignInAttemptReferences> {

  private constructor(input: EntityInput<Resolved<z.input<typeof SignInAttemptFields>, SignInAttemptReferences>>, isNew: boolean) {
    super(SignInAttemptFields, input, isNew)
  }

  static fromDTO(dto: SignInAttemptDTO & { version: number }): SignInAttempt {
    return new SignInAttempt(dto, false)
  }

  /** An attempt with every step of the policy to do, whether its user exists or not. */
  static start({ application, user, steps, now }: {
    application: ApplicationDTO,
    user: UserDTO | null,
    steps: SignInStep[],
    now: Date,
  }): SignInAttempt {
    const expiresAt = new Date(now.getTime() + LIFETIME_MS).toISOString()
    const progress = { pendingSteps: steps, doneSteps: [], failedTries: 0, expiresAt, completedAt: null }
    return new SignInAttempt({ application, user, ...progress }, true)
  }

  get userId(): UserId | null {
    return this.data.userId
  }

  get nextStep(): SignInStep | null {
    return this.data.pendingSteps[0] ?? null
  }

  get isLocked(): boolean {
    return this.data.failedTries >= MOST_FAILED_TRIES
  }

  isExpired(now: Date): boolean {
    return now >= new Date(this.data.expiresAt)
  }

  /** Its next step done: the last one completes it, and tells who signed in. */
  pass(now: Date): void {
    const [step, ...pendingSteps] = this.data.pendingSteps
    const doneSteps = [...this.data.doneSteps, step!]
    const completed = pendingSteps.length === 0
    this.change({ pendingSteps, doneSteps, completedAt: completed ? now.toISOString() : null })
    this.trackEvent(new SignInAttempt_Updated(this.data))
    if (completed) {
      const { applicationId, userId } = this.data
      this.trackEvent(new SignInAttempt_Completed({ id: this.id, applicationId, userId: userId!, amr: doneSteps }))
    }
  }

  fail(): void {
    this.change({ failedTries: this.data.failedTries + 1 })
    this.trackEvent(new SignInAttempt_Updated(this.data))
  }

  get progress(): SignInAttemptStartOutput {
    const { completedAt, expiresAt } = this.data
    return { id: this.id, nextStep: this.nextStep ? plain(this.nextStep) : null, completed: completedAt !== null, expiresAt }
  }

}
