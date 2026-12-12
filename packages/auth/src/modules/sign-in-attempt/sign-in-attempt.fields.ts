import { z }               from 'zod'
// --------------------------------------------------------
import { ApplicationId }   from './attributes/application-id'
import { SignInAttemptId } from './attributes/sign-in-attempt-id'
import { SignInStep }      from './attributes/sign-in-step'
import { UserId }          from './attributes/user-id'

/** One try to sign in to an application: the steps its policy asks for, done one by one. */
export const SignInAttemptFields = z.object({
  id: SignInAttemptId.schema(),
  applicationId: ApplicationId.schema(),
  userId: UserId.schema().nullable(),
  pendingSteps: z.array(SignInStep.schema()),
  doneSteps: z.array(SignInStep.schema()),
  failedTries: z.number().int().min(0),
  expiresAt: z.string(),
  completedAt: z.string().nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
})
