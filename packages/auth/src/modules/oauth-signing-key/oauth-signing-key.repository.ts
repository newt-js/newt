import { Repository }       from '@newt-js/core'
import type { ResolvedRow } from '@newt-js/core'
import type { ContextBase } from '@newt-js/core/application'
// --------------------------------------------------------
import { OauthSigningKey }  from './oauth-signing-key'

export class OauthSigningKey_Repository extends Repository<OauthSigningKey> {

  constructor(base: ContextBase) {
    super(base, base.database.records('oauth_signing_key'), { scope: 'none' })
  }

  protected toEntity(row: ResolvedRow<OauthSigningKey>): OauthSigningKey {
    return OauthSigningKey.fromDTO(row)
  }

}
