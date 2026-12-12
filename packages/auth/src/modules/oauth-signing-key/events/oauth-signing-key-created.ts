import { DomainEvent }                 from '@newt-js/core'
// --------------------------------------------------------
import { OauthSigningKeyPublicSchema } from '../oauth-signing-key.schema'

export class OauthSigningKey_Created extends DomainEvent<typeof OauthSigningKeyPublicSchema> {

  static readonly eventName = 'oauthSigningKey.created'
  static readonly schema = OauthSigningKeyPublicSchema

}
