import { DomainEvent }                    from '@newt-js/core'
// --------------------------------------------------------
import { OauthAuthorizationPublicFields } from '../oauth-authorization.fields'

/** Any change of it, whatever it was: who wants to know of every change listens to this one. */
export class OauthAuthorization_Updated extends DomainEvent<typeof OauthAuthorizationPublicFields> {

  static readonly eventName = 'oauthAuthorization.updated'
  static readonly schema = OauthAuthorizationPublicFields

}
