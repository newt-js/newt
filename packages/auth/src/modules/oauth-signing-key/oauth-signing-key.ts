import { Entity }                      from '@newt-js/core'
import type { EntityInput }            from '@newt-js/core'
import type { z }                      from 'zod'
// --------------------------------------------------------
import type { OauthSigningKeyId }      from './attributes/oauth-signing-key-id'
import { OauthSigningKey_Created }     from './events/oauth-signing-key-created'
import type { PublicJwk }              from './oauth-signing-key.contract'
import { OauthSigningKeyFields }       from './oauth-signing-key.fields'
import { OauthSigningKeyPublicFields } from './oauth-signing-key.fields'

export class OauthSigningKey extends Entity<typeof OauthSigningKeyFields, typeof OauthSigningKeyPublicFields> {

  private constructor(input: EntityInput<z.input<typeof OauthSigningKeyFields>>, isNew: boolean) {
    super(OauthSigningKeyFields, input, isNew, OauthSigningKeyPublicFields)
  }

  static fromDTO(row: OauthSigningKeyFields & { version: number }): OauthSigningKey {
    return new OauthSigningKey(row, false)
  }

  /** A new key, made by the module: its private half comes already encrypted. */
  static generate(props: {
    id: OauthSigningKeyId,
    publicJwk: PublicJwk,
    privateKeyEncrypted: string,
  }): OauthSigningKey {
    const key = new OauthSigningKey({ ...props, retiredAt: null }, true)
    key.trackEvent(new OauthSigningKey_Created(key.toDTO()))
    return key
  }

  /** The private half, encrypted: only the module that signs reads it. */
  get privateKeyEncrypted(): string {
    return this.data.privateKeyEncrypted
  }

}
