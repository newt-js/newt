import { Repository }              from '@newt-js/core'
import type { ResolvedRow }        from '@newt-js/core'
import type { ContextBase }        from '@newt-js/core/application'
// --------------------------------------------------------
import { UserEmailLink }           from './user-email-link'
import type { UserEmailLink_Deps } from './user-email-link.deps'

export class UserEmailLink_Repository extends Repository<UserEmailLink> {

  constructor(base: ContextBase, { user }: UserEmailLink_Deps) {
    super(base, base.database.records('user_email_link'), {
      scope: 'none',
      references: {
        userId: ids => user.find({ field: 'id', op: 'in', value: ids }),
      },
    })
  }

  protected toEntity(row: ResolvedRow<UserEmailLink>): UserEmailLink {
    return UserEmailLink.fromDTO(row)
  }

}
