import type { DTO }              from '@newt-js/core'
import { Repository }            from '@newt-js/core'
import type { ResolvedRow }      from '@newt-js/core'
import type { ContextBase }      from '@newt-js/core/application'
// --------------------------------------------------------
import { UserSignUp }            from './user-sign-up'
import type { UserSignUp_Deps }  from './user-sign-up.deps'
import type { UserSignUpSchema } from './user-sign-up.schema'

type UserSignUpFields = DTO<typeof UserSignUpSchema>

export type UserSignUpRow = UserSignUpFields & { version: number }

export class UserSignUp_Repository extends Repository<UserSignUp, UserSignUpRow> {

  constructor(base: ContextBase, { application }: UserSignUp_Deps) {
    const records = base.database.records<UserSignUpRow>('user_sign_up')
    super(base, records, {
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

  protected toEntity(row: ResolvedRow<UserSignUpRow, UserSignUp>): UserSignUp {
    return UserSignUp.fromDTO(row)
  }

}
