import { Repository }                  from '@newt-js/core'
import type { ResolvedRow }            from '@newt-js/core'
import type { ContextBase }            from '@newt-js/core/application'
// --------------------------------------------------------
import { UserPasswordReset }           from './user-password-reset'
import type { UserPasswordReset_Deps } from './user-password-reset.deps'

export class UserPasswordReset_Repository extends Repository<UserPasswordReset> {

  constructor(base: ContextBase, { application }: UserPasswordReset_Deps) {
    super(base, base.database.records('user_password_reset'), {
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

  protected toEntity(row: ResolvedRow<UserPasswordReset>): UserPasswordReset {
    return UserPasswordReset.fromDTO(row)
  }

}
