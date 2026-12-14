import type { DTO }            from '@newt-js/core'
import type { Resolved }       from '@newt-js/core'
import { z }                   from 'zod'
// --------------------------------------------------------
import type { ApplicationDTO } from '../application'
import type { UserDTO }        from '../user'
import { SignInStep }          from './attributes/sign-in-step'
import { SignInAttemptFields } from './sign-in-attempt.fields'

const LONGEST_ANSWER = 256

export type SignInAttemptDTO = Resolved<DTO<typeof SignInAttemptFields>, SignInAttemptReferences>
export type SignInAttemptReferences = { applicationId: ApplicationDTO, userId: UserDTO }

export const SignInAttemptStartInput = z.object({
  host: z.string().max(300),
  email: z.string().trim().toLowerCase().max(254).pipe(z.email()),
})
export type SignInAttemptStartInput = z.input<typeof SignInAttemptStartInput>
export type SignInAttemptStartOutput = {
  id: string,
  nextStep: SignInAttemptDTO['pendingSteps'][number] | null,
  completed: boolean,
  expiresAt: string,
}

export const SignInAttemptAnswerInput = z.object({
  attemptId: SignInAttemptFields.shape.id,
  step: SignInStep.schema(),
  answer: z.string().max(LONGEST_ANSWER),
})
export type SignInAttemptAnswerInput = z.input<typeof SignInAttemptAnswerInput>
export type SignInAttemptAnswerOutput = SignInAttemptStartOutput
