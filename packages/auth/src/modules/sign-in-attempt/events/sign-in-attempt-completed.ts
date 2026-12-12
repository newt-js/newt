import { DomainEvent }     from '@newt-js/core'
import { z }               from 'zod'
// --------------------------------------------------------
import { ApplicationId }   from '../value-objects/application-id'
import { SignInAttemptId } from '../value-objects/sign-in-attempt-id'
import { SignInStep }      from '../value-objects/sign-in-step'
import { UserId }          from '../value-objects/user-id'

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
