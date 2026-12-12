import { DomainEvent }                    from '@newt-js/core'
// --------------------------------------------------------
import { OauthAuthorizationPublicFields } from '../oauth-authorization.fields'

export class OauthAuthorization_Created extends DomainEvent<typeof OauthAuthorizationPublicFields> {

  static readonly eventName = 'oauthAuthorization.created'
  static readonly schema = OauthAuthorizationPublicFields

}
