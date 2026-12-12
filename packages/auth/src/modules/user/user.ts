import { Entity }              from '@newt-js/core'
import type { EntityInput }    from '@newt-js/core'
import type { Resolved }       from '@newt-js/core'
import type { z }              from 'zod'
// --------------------------------------------------------
import type { ApplicationDTO } from '../application'
import type { UserId }         from './attributes/user-id'
import { User_AccessGranted }  from './events/user-access-granted'
import { User_AccessRevoked }  from './events/user-access-revoked'
import { User_Created }        from './events/user-created'
import { User_SignedUp }       from './events/user-signed-up'
import { User_Updated }        from './events/user-updated'
import type { UserDTO }        from './user.contract'
import type { UserReferences } from './user.contract'
import { UserFields }          from './user.fields'

export class User extends Entity<typeof UserFields, typeof UserFields, UserReferences> {

  private constructor(input: EntityInput<Resolved<z.input<typeof UserFields>, UserReferences>>, isNew: boolean) {
    super(UserFields, input, isNew)
  }

  static fromDTO(dto: UserDTO & { version: number }): User {
    return new User(dto, false)
  }

  /** A user of the application, its email not verified yet. */
  static create(props: {
    application: ApplicationDTO,
    email: string | null,
    name: string,
    id?: UserId,
  }): User {
    const user = new User({ ...props, emailVerified: false, revokedAt: null }, true)
    // What it keeps, the application by its id: events carry ids.
    user.trackEvent(new User_Created(user.data))
    return user
  }

  /** A user whose email is proved already, so it gets none: its password comes from the link it is sent to. */
  static proved(props: {
    application: ApplicationDTO,
    email: string | null,
    name: string,
  }): User {
    const user = new User({ ...props, emailVerified: true, revokedAt: null }, true)
    user.trackEvent(new User_Created(user.data))
    return user
  }

  /** The same name as before changes nothing, and nothing is told. */
  rename(name: string): void {
    this.change({ name })
    if (this.hasPendingChanges) {
      this.trackEvent(new User_Updated(this.data))
    }
  }

  /** Its email is its own: it opened a link sent there. One already verified changes nothing, and nothing is told. */
  verifyEmail(): void {
    this.change({ emailVerified: true })
    if (this.hasPendingChanges) {
      this.trackEvent(new User_Updated(this.data))
    }
  }

  /** A user an admin lets in, with no password: it sets one from the email it gets. */
  static grantAccess(props: {
    application: ApplicationDTO,
    email: string | null,
    name: string,
  }): User {
    const user = User.create(props)
    user.trackEvent(new User_AccessGranted(user.data))
    return user
  }

  get isRevoked(): boolean {
    return this.data.revokedAt !== null
  }

  /** An admin takes its access away. Once taken, taking it again changes nothing, and nothing is told. */
  revokeAccess(now: Date): void {
    if (this.isRevoked) {
      return
    }
    const revokedAt = now.toISOString()
    this.change({ revokedAt })
    this.trackEvent(new User_Updated(this.data))
    this.trackEvent(new User_AccessRevoked({ ...this.data, revokedAt }))
  }

  /** An admin lets it in again: the same user, with no password, as anyone new. */
  grantAccessAgain(name: string): void {
    this.change({ name, revokedAt: null, emailVerified: false })
    this.trackEvent(new User_Updated(this.data))
    this.trackEvent(new User_AccessGranted(this.data))
  }

  /**
   * A user that signed up by itself, with no password: it sets one from the email it gets. It has the id its sign-up has:
   * a sign-up makes one user, however many times it is worked on.
   */
  static signUp(props: {
    application: ApplicationDTO,
    email: string | null,
    name: string,
    id: UserId,
  }): User {
    const user = User.create(props)
    user.trackEvent(new User_SignedUp(user.data))
    return user
  }

}
