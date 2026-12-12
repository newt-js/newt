import type { DTO }             from '@newt-js/core'
import { z }                    from 'zod'
// --------------------------------------------------------
import { UserEmailLinkId }      from './attributes/user-email-link-id'
import { UserEmailLinkPurpose } from './attributes/user-email-link-purpose'
import { UserId }               from './attributes/user-id'

/** A link sent by email that works once and expires. Its token is only ever kept hashed. */
export const UserEmailLinkFields = z.object({
  id: UserEmailLinkId.schema(),
  userId: UserId.schema(),
  purpose: UserEmailLinkPurpose.schema(),
  tokenHash: z.string(),
  expiresAt: z.string(),
  usedAt: z.string().nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
})
export type UserEmailLinkFields = DTO<typeof UserEmailLinkFields>

/** What a link shows: never its token's hash. */
export const UserEmailLinkPublicFields = UserEmailLinkFields.omit({ tokenHash: true })
