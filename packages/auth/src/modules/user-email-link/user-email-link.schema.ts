import type { DTO }             from '@newt-js/core'
import type { Resolved }        from '@newt-js/core'
import { z }                    from 'zod'
// --------------------------------------------------------
import type { UserDTO }         from '../user'
import { UserEmailLinkId }      from './value-objects/user-email-link-id'
import { UserEmailLinkPurpose } from './value-objects/user-email-link-purpose'
import { UserId }               from './value-objects/user-id'

/** A link sent by email that works once and expires. Its token is only ever kept hashed. */
export const UserEmailLinkSchema = z.object({
  id: UserEmailLinkId.schema(),
  userId: UserId.schema(),
  purpose: UserEmailLinkPurpose.schema(),
  tokenHash: z.string(),
  expiresAt: z.string(),
  usedAt: z.string().nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
})

/** What a link shows: never its token's hash. */
export const UserEmailLinkPublicSchema = UserEmailLinkSchema.omit({ tokenHash: true })

/** The token of a link, as it came in its email, and what it is used for: a link works only for its purpose. */
export const UserEmailLinkRedeemableSchema = z.object({
  token: z.string().max(100),
  purposes: z.array(UserEmailLinkPurpose.schema()),
})

/** Whom an admin sends a new access email to. */
export const UserEmailLinkResendAccessSchema = z.object({
  userId: UserId.schema(),
})

/** Whom an access link is given for, and where its page goes on to once the password is set. */
export const UserEmailLinkIssueSchema = z.object({
  userId: UserId.schema(),
  returnTo: z.string(),
})

/** The user a link is of, shown whole in its DTO. */
export type UserEmailLinkReferences = { userId: UserDTO }

export type UserEmailLinkFields = DTO<typeof UserEmailLinkSchema>
export type UserEmailLinkResendAccessDTO = z.input<typeof UserEmailLinkResendAccessSchema>
export type UserEmailLinkIssueDTO = z.input<typeof UserEmailLinkIssueSchema>
/** An access link, whole: the only time it is seen. */
export type UserEmailLinkIssuedDTO = { address: string }
export type UserEmailLinkRedeemableDTO = z.input<typeof UserEmailLinkRedeemableSchema>
export type UserEmailLinkDTO = Resolved<DTO<typeof UserEmailLinkPublicSchema>, UserEmailLinkReferences>
