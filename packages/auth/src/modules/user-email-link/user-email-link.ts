import { Entity }                       from '@newt-js/core'
import type { EntityInput }             from '@newt-js/core'
import type { Resolved }                from '@newt-js/core'
import type { z }                       from 'zod'
// --------------------------------------------------------
import type { UserDTO }                 from '../user'
import { UserEmailLink_Created }        from './events/user-email-link-created'
import { UserEmailLink_Updated }        from './events/user-email-link-updated'
import type { UserEmailLinkFields }     from './user-email-link.schema'
import { UserEmailLinkPublicSchema }    from './user-email-link.schema'
import type { UserEmailLinkReferences } from './user-email-link.schema'
import { UserEmailLinkSchema }          from './user-email-link.schema'
import type { UserEmailLinkPurpose }    from './value-objects/user-email-link-purpose'

const HOUR_MS = 60 * 60 * 1000

/** How long each works: who was given access, or signed up, has some days; who asked to reset its password is there, waiting for it. */
const LIFETIME_MS: Record<UserEmailLinkPurpose['value'], number> = { access: 3 * 24 * HOUR_MS, reset: HOUR_MS }

export type UserEmailLinkCreateProps = {
  user: UserDTO,
  purpose: UserEmailLinkPurpose,
  tokenHash: string,
  now: Date,
}

type UserEmailLinkRowDTO = Resolved<UserEmailLinkFields, UserEmailLinkReferences>

export class UserEmailLink
  extends Entity<typeof UserEmailLinkSchema, typeof UserEmailLinkPublicSchema, UserEmailLinkReferences> {

  private constructor(input: EntityInput<Resolved<z.input<typeof UserEmailLinkSchema>, UserEmailLinkReferences>>, isNew: boolean) {
    super(UserEmailLinkSchema, input, isNew, UserEmailLinkPublicSchema)
  }

  static fromDTO(row: UserEmailLinkRowDTO & { version: number }): UserEmailLink {
    return new UserEmailLink(row, false)
  }

  static create({ now, ...props }: UserEmailLinkCreateProps): UserEmailLink {
    const expiresAt = new Date(now.getTime() + LIFETIME_MS[props.purpose.value]).toISOString()
    const link = new UserEmailLink({ ...props, expiresAt, usedAt: null }, true)
    link.trackEvent(new UserEmailLink_Created(link.data))
    return link
  }

  isUsable(now: Date): boolean {
    return this.data.usedAt === null && now < new Date(this.data.expiresAt)
  }

  /** Spent: it never works again. Using it twice changes nothing. */
  use(now: Date): void {
    if (this.data.usedAt === null) {
      this.change({ usedAt: now.toISOString() })
      this.trackEvent(new UserEmailLink_Updated(this.data))
    }
  }

}
