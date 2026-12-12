import { Repository }                   from '@newt-js/core'
import type { ResolvedRow }             from '@newt-js/core'
import type { ContextBase }             from '@newt-js/core/application'
// --------------------------------------------------------
import { OauthAuthorization }           from './oauth-authorization'
import type { OauthAuthorization_Deps } from './oauth-authorization.deps'

export class OauthAuthorization_Repository extends Repository<OauthAuthorization> {

  constructor(base: ContextBase, { applicationClient, user }: OauthAuthorization_Deps) {
    super(base, base.database.records('oauth_authorization'), {
      scope: 'none',
      references: {
        clientId: ids => applicationClient.find({ field: 'id', op: 'in', value: ids }),
        userId: ids => user.find({ field: 'id', op: 'in', value: ids }),
      },
    })
  }

  protected toEntity(row: ResolvedRow<OauthAuthorization>): OauthAuthorization {
    return OauthAuthorization.fromDTO(row)
  }

}
