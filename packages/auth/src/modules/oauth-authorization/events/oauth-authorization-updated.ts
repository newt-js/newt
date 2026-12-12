import { DomainEvent }                    from '@newt-js/core'
// --------------------------------------------------------
import { OauthAuthorizationPublicSchema } from '../oauth-authorization.schema'

/** Any change of it, whatever it was: who wants to know of every change listens to this one. */
export class OauthAuthorization_Updated extends DomainEvent<typeof OauthAuthorizationPublicSchema> {

  static readonly eventName = 'oauthAuthorization.updated'
  static readonly schema = OauthAuthorizationPublicSchema

}
