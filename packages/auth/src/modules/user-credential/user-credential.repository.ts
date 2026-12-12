import { Repository }               from '@newt-js/core'
import type { ResolvedRow }         from '@newt-js/core'
import type { ContextBase }         from '@newt-js/core/application'
// --------------------------------------------------------
import { UserCredential }           from './user-credential'
import type { UserCredential_Deps } from './user-credential.deps'

export class UserCredential_Repository extends Repository<UserCredential> {

  constructor(base: ContextBase, { user }: Pick<UserCredential_Deps, 'user'>) {
    super(base, base.database.records('user_credential'), {
      scope: 'none',
      references: {
        userId: ids => user.find({ field: 'id', op: 'in', value: ids }),
      },
    })
  }

  protected toEntity(
    row: ResolvedRow<UserCredential>,
  ): UserCredential {
    return UserCredential.fromDTO(row)
  }

}
