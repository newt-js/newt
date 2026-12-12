import { Repository }              from '@newt-js/core'
import type { ResolvedRow }        from '@newt-js/core'
import type { ContextBase }        from '@newt-js/core/application'
// --------------------------------------------------------
import { SignInSession }           from './sign-in-session'
import type { SignInSession_Deps } from './sign-in-session.deps'

export class SignInSession_Repository extends Repository<SignInSession> {

  constructor(base: ContextBase, { application, user }: SignInSession_Deps) {
    super(base, base.database.records('sign_in_session'), {
      scope: 'none',
      references: {
        applicationId: ids => application.find({ field: 'id', op: 'in', value: ids }),
        userId: ids => user.find({ field: 'id', op: 'in', value: ids }),
      },
    })
  }

  protected toEntity(row: ResolvedRow<SignInSession>): SignInSession {
    return SignInSession.fromDTO(row)
  }

}
