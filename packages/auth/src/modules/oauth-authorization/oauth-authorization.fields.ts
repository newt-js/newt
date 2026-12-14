import type { DTO }             from '@newt-js/core'
import { z }                    from 'zod'
// --------------------------------------------------------
import { ApplicationClientId }  from './attributes/application-client-id'
import { OauthAuthorizationId } from './attributes/oauth-authorization-id'
import { UserId }               from './attributes/user-id'

/** What someone signed in allowed a client: its code is only ever kept hashed, and is exchanged once. */
export const OauthAuthorizationFields = z.object({
  id: OauthAuthorizationId.schema(),
  clientId: ApplicationClientId.schema(),
  userId: UserId.schema(),
  redirectUri: z.string(),
  scopes: z.array(z.string()),
  codeChallenge: z.string(),
  nonce: z.string().nullable(),
  amr: z.array(z.string()),
  authTime: z.string(),
  codeHash: z.string(),
  expiresAt: z.string(),
  usedAt: z.string().nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
})
export type OauthAuthorizationFields = DTO<typeof OauthAuthorizationFields>

/** What an authorization shows: never its code's hash. */
export const OauthAuthorizationPublicFields = OauthAuthorizationFields.omit({ codeHash: true })
