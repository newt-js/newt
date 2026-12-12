import { Entity }                       from '@newt-js/core'
import type { EntityInput }             from '@newt-js/core'
import type { Resolved }                from '@newt-js/core'
import type { z }                       from 'zod'
// --------------------------------------------------------
import type { ApplicationDTO }          from '../application'
import type { UserDTO }                 from '../user'
import type { SignInAttemptId }         from './attributes/sign-in-attempt-id'
import type { SignInStep }              from './attributes/sign-in-step'
import type { UserId }                  from './attributes/user-id'
import { SignInSession_Created }        from './events/sign-in-session-created'
import { SignInSession_Updated }        from './events/sign-in-session-updated'
import type { SignInSessionReferences } from './sign-in-session.contract'
import { SignInSessionFields }          from './sign-in-session.fields'
import { SignInSessionPublicFields }    from './sign-in-session.fields'

/** How long a session lasts, however much it is used. */
const LIFETIME_MS = 8 * 60 * 60 * 1000

type SignInSessionRowDTO = Resolved<SignInSessionFields, SignInSessionReferences>

export class SignInSession
  extends Entity<typeof SignInSessionFields, typeof SignInSessionPublicFields, SignInSessionReferences> {

  private constructor(input: EntityInput<Resolved<z.input<typeof SignInSessionFields>, SignInSessionReferences>>, isNew: boolean) {
    super(SignInSessionFields, input, isNew, SignInSessionPublicFields)
  }

  static fromDTO(row: SignInSessionRowDTO & { version: number }): SignInSession {
    return new SignInSession(row, false)
  }

  /** A session of the attempt's user, for as long as LIFETIME_MS. */
  static open({ now, ...props }: {
    application: ApplicationDTO,
    user: UserDTO,
    attemptId: SignInAttemptId,
    amr: SignInStep[],
    tokenHash: string,
    now: Date,
  }): SignInSession {
    const expiresAt = new Date(now.getTime() + LIFETIME_MS).toISOString()
    const session = new SignInSession({ ...props, expiresAt, endedAt: null }, true)
    session.trackEvent(new SignInSession_Created(session.data))
    return session
  }

  get userId(): UserId {
    return this.data.userId
  }

  get application(): ApplicationDTO {
    return this.toDTO().application
  }

  isAlive(now: Date): boolean {
    return this.data.endedAt === null && now < new Date(this.data.expiresAt)
  }

  end(now: Date): void {
    this.change({ endedAt: now.toISOString() })
    this.trackEvent(new SignInSession_Updated(this.data))
  }

}
