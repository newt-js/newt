import type { DTO }          from '@newt-js/core'
import { z }                 from 'zod'
// --------------------------------------------------------
import { OauthSigningKeyId } from './attributes/oauth-signing-key-id'

/** A public key as a JWK: what anyone needs to check a signature. */
const PublicJwk = z.object({
  kty: z.literal('RSA'),
  n: z.string(),
  e: z.string(),
  alg: z.literal('RS256'),
  use: z.literal('sig'),
  kid: z.string(),
})

/** A key that signs tokens; its id is the `kid` in their header, so keys can rotate. Its private half is kept encrypted. */
export const OauthSigningKeyFields = z.object({
  id: OauthSigningKeyId.schema(),
  publicJwk: PublicJwk,
  privateKeyEncrypted: z.string(),
  retiredAt: z.string().nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
})
export type OauthSigningKeyFields = DTO<typeof OauthSigningKeyFields>

/** What a key shows: never its private half, not even encrypted. */
export const OauthSigningKeyPublicFields = OauthSigningKeyFields.omit({
  privateKeyEncrypted: true,
})
