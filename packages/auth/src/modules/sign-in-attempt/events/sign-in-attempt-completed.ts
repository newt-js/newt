import { DomainEvent }     from '@newt-js/core'
import { z }               from 'zod'
// --------------------------------------------------------
import { ApplicationId }   from '../attributes/application-id'
import { SignInAttemptId } from '../attributes/sign-in-attempt-id'
import { SignInStep }      from '../attributes/sign-in-step'
import { UserId }          from '../attributes/user-id'

const SignInAttemptCompletedSchema = z.object({
  id: SignInAttemptId.schema(),
  applicationId: ApplicationId.schema(),
  userId: UserId.schema(),
  amr: z.array(SignInStep.schema()),
})

/** Every step done: who signed in, where, and how (`amr`). */
export class SignInAttempt_Completed extends DomainEvent<typeof SignInAttemptCompletedSchema> {

  static readonly eventName = 'signInAttempt.completed'
  static readonly schema = SignInAttemptCompletedSchema

}
