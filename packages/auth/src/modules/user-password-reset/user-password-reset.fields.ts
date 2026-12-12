import { z }                   from 'zod'
// --------------------------------------------------------
import { ApplicationId }       from './attributes/application-id'
import { UserPasswordResetId } from './attributes/user-password-reset-id'

/** Someone who asked to choose a new password in an application, whether it has a user with that email or not. */
export const UserPasswordResetFields = z.object({
  id: UserPasswordResetId.schema(),
  applicationId: ApplicationId.schema(),
  email: z.string().trim().toLowerCase().max(254).pipe(z.email()),
  createdAt: z.string(),
  updatedAt: z.string(),
})
