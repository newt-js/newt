import { DomainEventEmitter }             from '@newt-js/core'
import { Module }                         from '@newt-js/core'
import { UseCase }                        from '@newt-js/core'
import type { ContextBase }               from '@newt-js/core/application'
import type { JWK }                       from 'jose'
import type { JWTPayload }                from 'jose'
import { SignJWT }                        from 'jose'
import { compactVerify }                  from 'jose'
import { createLocalJWKSet }              from 'jose'
import { decodeJwt }                      from 'jose'
import { exportJWK }                      from 'jose'
import { generateKeyPair }                from 'jose'
import { importJWK }                      from 'jose'
// --------------------------------------------------------
import { OauthSigningKeyId }              from './attributes/oauth-signing-key-id'
import { NoSigningKey }                   from './errors/no-signing-key'
import { OauthSigningKey_Created }        from './events/oauth-signing-key-created'
import { OauthSigningKey }                from './oauth-signing-key'
import type { OauthSigningKeyJwksOutput } from './oauth-signing-key.contract'
import { OauthSigningKeySignInput }       from './oauth-signing-key.contract'
import { OauthSigningKeyVerifyInput }     from './oauth-signing-key.contract'
import type { PublicJwk }                 from './oauth-signing-key.contract'
import { OauthSigningKey_Repository }     from './oauth-signing-key.repository'
import { registerOauthSigningKeyRoutes }  from './oauth-signing-key.routes'

/** The secret that encrypts the private keys, from `.env`: 32 random bytes in base64url. */
async function encryptionKey(): Promise<CryptoKey> {
  const secret = Buffer.from(Bun.env.AUTH_SIGNING_KEYS_SECRET ?? '', 'base64url')
  if (secret.length !== 32) {
    // Made with: bun -e "console.log(crypto.getRandomValues(Buffer.alloc(32)).toString('base64url'))"
    throw new Error('AUTH_SIGNING_KEYS_SECRET must be 32 random bytes in base64url')
  }
  return crypto.subtle.importKey('raw', secret, 'AES-GCM', false, ['encrypt', 'decrypt'])
}

/** A private key as kept: AES-GCM with the secret of `.env`, its iv first. A leaked table signs nothing. */
async function encryptPrivateKey(privateJwk: object): Promise<string> {
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const plain = new TextEncoder().encode(JSON.stringify(privateJwk))
  const sealed = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await encryptionKey(), plain)
  return `${Buffer.from(iv).toString('base64url')}.${Buffer.from(sealed).toString('base64url')}`
}

async function decryptPrivateKey(encrypted: string): Promise<JWK> {
  const [iv = '', sealed = ''] = encrypted.split('.')
  const plain = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: Buffer.from(iv, 'base64url') },
    await encryptionKey(),
    Buffer.from(sealed, 'base64url'),
  )
  return JSON.parse(new TextDecoder().decode(plain)) as JWK
}

/** RS256: the one every OpenID client must accept. */
const ALGORITHM = 'RS256'

/** Two first keys made at once: the second is undone, and the first one used. */
class KeyAlreadyMade extends Error {}

/** The keys that sign auth's tokens. Only this module ever reads a private key. */
export class OauthSigningKey_Module extends Module {

  static initialize(base: ContextBase): OauthSigningKey_Module {
    const repository = new OauthSigningKey_Repository(base)
    const module = new OauthSigningKey_Module(base, repository)
    return module
  }

  readonly events = {
    created: new DomainEventEmitter(this.bus, OauthSigningKey_Created),
  }

  readonly routes

  private constructor(
    base: ContextBase,
    private readonly repository: OauthSigningKey_Repository,
  ) {
    super('oauthSigningKey', base)
    this.routes = registerOauthSigningKeyRoutes(base.router, this)
  }

  /** Makes the first key if there is none. Run when auth starts: signing a token never writes. */
  @UseCase()
  async ensureActiveKey(): Promise<void> {
    const active = await this.activeKey()
    if (active) {
      // A wrong AUTH_SIGNING_KEYS_SECRET stops auth here, not at the first token.
      await decryptPrivateKey(active.privateKeyEncrypted)
      return
    }
    const { publicKey, privateKey } = await generateKeyPair(ALGORITHM, { extractable: true })
    const id = OauthSigningKeyId.generate()
    const publicJwk = { ...await exportJWK(publicKey), alg: ALGORITHM, use: 'sig', kid: id.value } as PublicJwk
    const key = OauthSigningKey.generate({ id, publicJwk, privateKeyEncrypted: await encryptPrivateKey(await exportJWK(privateKey)) })
    try {
      // Two instances starting at once: the guard lines them up, and the second leaves the first key.
      await this.repository.persist(key, {
        guard: ['auth.oauthSigningKey.first'],
        after: async () => {
          if ((await this.repository.find({ retiredAt: null }, { limit: 2 })).length > 1) {
            throw new KeyAlreadyMade()
          }
        },
      })
    } catch (error) {
      if (!(error instanceof KeyAlreadyMade)) {
        throw error
      }
    }
  }

  /** A token signed with the active key, its `kid` in the header. */
  @UseCase()
  async sign(input: OauthSigningKeySignInput): Promise<string> {
    const { claims, type } = OauthSigningKeySignInput.parse(input)
    const key = await this.activeKey()
    if (!key) {
      throw new NoSigningKey()
    }
    const privateKey = await importJWK(await decryptPrivateKey(key.privateKeyEncrypted), ALGORITHM)
    return new SignJWT(claims as JWTPayload)
      .setProtectedHeader({ alg: ALGORITHM, typ: type, kid: key.toDTO().id })
      .sign(privateKey)
  }

  /** The claims of a token of that type signed by one of these keys for that issuer, even expired; of any other, null. */
  @UseCase()
  async verify(input: OauthSigningKeyVerifyInput): Promise<JWTPayload | null> {
    const parsed = OauthSigningKeyVerifyInput.safeParse(input)
    if (!parsed.success) {
      return null
    }
    try {
      const verified = await compactVerify(parsed.data.token, createLocalJWKSet(await this.jwks()), { algorithms: [ALGORITHM] })
      const claims = decodeJwt(parsed.data.token)
      // An access token is no id_token, nor the other way round.
      return verified.protectedHeader.typ === parsed.data.type && claims.iss === parsed.data.issuer ? claims : null
    } catch {
      return null
    }
  }

  /** The public keys still in use, as `jwks_uri` gives them. */
  @UseCase()
  async jwks(): Promise<OauthSigningKeyJwksOutput> {
    const keys = await this.repository.find({ retiredAt: null }, { orderBy: [{ field: 'createdAt', direction: 'desc' }] })
    return { keys: keys.map(each => each.toDTO().publicJwk) }
  }

  /** The newest key not retired. */
  private async activeKey(): Promise<OauthSigningKey | undefined> {
    const [key] = await this.repository.find({ retiredAt: null }, { orderBy: [{ field: 'createdAt', direction: 'desc' }], limit: 1 })
    return key
  }

}
