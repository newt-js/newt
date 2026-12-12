import type { DTO }        from '@newt-js/core'
import { z }               from 'zod'
// --------------------------------------------------------
import { ApplicationId }   from './attributes/application-id'
import { SignInAttemptId } from './attributes/sign-in-attempt-id'
import { SignInSessionId } from './attributes/sign-in-session-id'
import { SignInStep }      from './attributes/sign-in-step'
import { UserId }          from './attributes/user-id'

/** Who signed in to an application, and how. Its token is only ever kept hashed. */
export const SignInSessionFields = z.object({
  id: SignInSessionId.schema(),
  applicationId: ApplicationId.schema(),
  userId: UserId.schema(),
  attemptId: SignInAttemptId.schema(),
  amr: z.array(SignInStep.schema()),
  tokenHash: z.string(),
  expiresAt: z.string(),
  endedAt: z.string().nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
})
export type SignInSessionFields = DTO<typeof SignInSessionFields>

/** What a session shows: never its token's hash, nor the attempt it only keeps to open once. */
export const SignInSessionPublicFields = SignInSessionFields.omit({
  tokenHash: true,
  attemptId: true,
})
