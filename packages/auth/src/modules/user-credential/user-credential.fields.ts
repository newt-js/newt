import type { DTO }           from '@newt-js/core'
import { z }                  from 'zod'
// --------------------------------------------------------
import { UserCredentialId }   from './attributes/user-credential-id'
import { UserCredentialKind } from './attributes/user-credential-kind'
import { UserId }             from './attributes/user-id'

/** How a user proves who it is: today, a password. */
export const UserCredentialFields = z.object({
  id: UserCredentialId.schema(),
  userId: UserId.schema(),
  kind: UserCredentialKind.schema(),
  secretHash: z.string().nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
})
export type UserCredentialFields = DTO<typeof UserCredentialFields>

/** What a credential shows: never its secret. */
export const UserCredentialPublicFields = UserCredentialFields.omit({
  secretHash: true,
})
