import { DomainEvent }                 from '@newt-js/core'
// --------------------------------------------------------
import { OauthSigningKeyPublicFields } from '../oauth-signing-key.fields'

export class OauthSigningKey_Created extends DomainEvent<typeof OauthSigningKeyPublicFields> {

  static readonly eventName = 'oauthSigningKey.created'
  static readonly schema = OauthSigningKeyPublicFields

}
