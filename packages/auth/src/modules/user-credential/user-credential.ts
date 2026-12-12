import { Entity }                          from '@newt-js/core'
import type { EntityInput }                from '@newt-js/core'
import type { Resolved }                   from '@newt-js/core'
import type { z }                          from 'zod'
// --------------------------------------------------------
import type { UserDTO }                    from '../user'
import { UserCredential_Created }          from './events/user-credential-created'
import { UserCredential_Deleted }          from './events/user-credential-deleted'
import { UserCredential_SetFromEmailLink } from './events/user-credential-set-from-email-link'
import { UserCredential_Updated }          from './events/user-credential-updated'
import type { UserCredentialFields }       from './user-credential.schema'
import { UserCredentialPublicSchema }      from './user-credential.schema'
import type { UserCredentialReferences }   from './user-credential.schema'
import { UserCredentialSchema }            from './user-credential.schema'
import { UserCredentialKind }              from './value-objects/user-credential-kind'
import type { UserEmailLinkId }            from './value-objects/user-email-link-id'

export type UserCredentialPasswordProps = {
  user: UserDTO,
  secretHash: string,
}

export type UserCredentialPasswordFromEmailLinkProps = UserCredentialPasswordProps & {
  emailLinkId: UserEmailLinkId,
}

export type UserCredentialChangeFromEmailLinkProps = {
  secretHash: string,
  emailLinkId: UserEmailLinkId,
}

type UserCredentialRowDTO = Resolved<UserCredentialFields, UserCredentialReferences>

export class UserCredential extends Entity<typeof UserCredentialSchema, typeof UserCredentialPublicSchema, UserCredentialReferences> {

  private constructor(
    input: EntityInput<Resolved<z.input<typeof UserCredentialSchema>, UserCredentialReferences>>,
    isNew: boolean,
  ) {
    super(UserCredentialSchema, input, isNew, UserCredentialPublicSchema)
  }

  static fromDTO(
    row: UserCredentialRowDTO & { version: number },
  ): UserCredential {
    return new UserCredential(row, false)
  }

  /** A password, by its hash: the password itself is never kept. */
  static password(props: UserCredentialPasswordProps): UserCredential {
    const input = { ...props, kind: UserCredentialKind.password }
    const credential = new UserCredential(input, true)
    credential.trackEvent(new UserCredential_Created(credential.data))
    return credential
  }

  /** A first password, set from an email link: it tells, so the link is spent. */
  static passwordFromEmailLink({ emailLinkId, ...props }: UserCredentialPasswordFromEmailLinkProps): UserCredential {
    const credential = UserCredential.password(props)
    credential.trackEvent(new UserCredential_SetFromEmailLink({ userId: credential.data.userId, emailLinkId }))
    return credential
  }

  get secretHash(): string | null {
    return this.data.secretHash
  }

  changeSecret(secretHash: string): void {
    this.change({ secretHash })
    this.trackEvent(new UserCredential_Updated(this.data))
  }

  /** Another password, set from an email link: it tells, so the link is spent. */
  changeSecretFromEmailLink({ secretHash, emailLinkId }: UserCredentialChangeFromEmailLinkProps): void {
    this.changeSecret(secretHash)
    this.trackEvent(new UserCredential_SetFromEmailLink({ userId: this.data.userId, emailLinkId }))
  }

  /** Whether it changed at a moment or after it: a link from before does not work any more. */
  hasChangedSince(moment: string): boolean {
    return this.data.updatedAt >= moment
  }

  delete(): void {
    this.markAsDeleted()
    this.trackEvent(new UserCredential_Deleted(this.data))
  }

}
