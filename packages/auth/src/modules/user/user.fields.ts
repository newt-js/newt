import { z }             from 'zod'
// --------------------------------------------------------
import { ApplicationId } from './attributes/application-id'
import { UserId }        from './attributes/user-id'

/** Kept in lower case: `Ana@Example.com` and `ana@example.com` are one. */
const EMAIL = z.string().trim().toLowerCase().max(254).pipe(z.email())

/** A user of one application: tokens say its id, never its email. */
export const UserFields = z.object({
  id: UserId.schema(),
  applicationId: ApplicationId.schema(),
  email: EMAIL.nullable(),
  emailVerified: z.boolean(),
  name: z.string().trim().min(1).max(100),
  revokedAt: z.string().nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
})
