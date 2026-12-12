import { Repository }       from '@newt-js/core'
import type { ResolvedRow } from '@newt-js/core'
import type { ContextBase } from '@newt-js/core/application'
// --------------------------------------------------------
import { User }             from './user'
import type { User_Deps }   from './user.deps'

export class User_Repository extends Repository<User> {

  constructor(base: ContextBase, { application }: User_Deps) {
    super(base, base.database.records('user'), {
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

  protected toEntity(row: ResolvedRow<User>): User {
    return User.fromDTO(row)
  }

}
