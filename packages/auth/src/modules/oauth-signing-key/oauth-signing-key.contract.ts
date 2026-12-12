import type { DTO }                         from '@newt-js/core'
import { z }                                from 'zod'
// --------------------------------------------------------
import type { OauthSigningKeyPublicFields } from './oauth-signing-key.fields'

export type OauthSigningKeyDTO = DTO<typeof OauthSigningKeyPublicFields>
export type PublicJwk = OauthSigningKeyDTO['publicJwk']

export const OauthSigningKeySignInput = z.object({
  claims: z.record(z.string(), z.unknown()),
  type: z.enum(['JWT', 'at+jwt', 'logout+jwt']),
})
export type OauthSigningKeySignInput = z.input<typeof OauthSigningKeySignInput>

export const OauthSigningKeyVerifyInput = z.object({
  token: z.string().max(10_000),
  issuer: z.string(),
  type: OauthSigningKeySignInput.shape.type,
})
export type OauthSigningKeyVerifyInput = z.input<typeof OauthSigningKeyVerifyInput>

export type OauthSigningKeyJwksOutput = { keys: PublicJwk[] }
