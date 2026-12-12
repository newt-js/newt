import { z }             from 'zod'
// --------------------------------------------------------
import { ApplicationId } from './attributes/application-id'
import { UserSignUpId }  from './attributes/user-sign-up-id'

/** Someone who asked to sign up to an application, whether its email was already there or not. */
export const UserSignUpFields = z.object({
  id: UserSignUpId.schema(),
  applicationId: ApplicationId.schema(),
  email: z.string().trim().toLowerCase().max(254).pipe(z.email()),
  name: z.string().trim().min(1).max(100),
  createdAt: z.string(),
  updatedAt: z.string(),
})
