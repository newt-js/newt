import { Repository }           from '@newt-js/core'
import type { ResolvedRow }     from '@newt-js/core'
import type { ContextBase }     from '@newt-js/core/application'
// --------------------------------------------------------
import { UserSignUp }           from './user-sign-up'
import type { UserSignUp_Deps } from './user-sign-up.deps'

export class UserSignUp_Repository extends Repository<UserSignUp> {

  constructor(base: ContextBase, { application }: UserSignUp_Deps) {
    super(base, base.database.records('user_sign_up'), {
      scope: 'none',
      references: {
        applicationId: ids => application.find({
          field: 'id',
          op: 'in',
          value: ids,
        }),
      },
    })
  }

  protected toEntity(row: ResolvedRow<UserSignUp>): UserSignUp {
    return UserSignUp.fromDTO(row)
  }

}
