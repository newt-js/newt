import { DomainEvent }                    from '@newt-js/core'
// --------------------------------------------------------
import { OauthAuthorizationPublicSchema } from '../oauth-authorization.schema'

export class OauthAuthorization_Created extends DomainEvent<typeof OauthAuthorizationPublicSchema> {

  static readonly eventName = 'oauthAuthorization.created'
  static readonly schema = OauthAuthorizationPublicSchema

}
