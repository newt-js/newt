import { Repository }              from '@newt-js/core'
import type { ResolvedRow }        from '@newt-js/core'
import type { ContextBase }        from '@newt-js/core/application'
// --------------------------------------------------------
import { SignInAttempt }           from './sign-in-attempt'
import type { SignInAttempt_Deps } from './sign-in-attempt.deps'

export class SignInAttempt_Repository extends Repository<SignInAttempt> {

  constructor(base: ContextBase, { application, user }: SignInAttempt_Deps) {
    super(base, base.database.records('sign_in_attempt'), {
      scope: 'none',
      references: {
        applicationId: ids => application.find({ field: 'id', op: 'in', value: ids }),
        userId: ids => user.find({ field: 'id', op: 'in', value: ids }),
      },
    })
  }

  protected toEntity(
    row: ResolvedRow<SignInAttempt>,
  ): SignInAttempt {
    return SignInAttempt.fromDTO(row)
  }

}
