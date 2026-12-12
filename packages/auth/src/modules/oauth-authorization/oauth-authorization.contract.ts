import type { DTO }                            from '@newt-js/core'
import type { Resolved }                       from '@newt-js/core'
import { z }                                   from 'zod'
// --------------------------------------------------------
import type { ApplicationClientDTO }           from '../application-client'
import type { UserDTO }                        from '../user'
import { OauthAuthorizationFields }            from './oauth-authorization.fields'
import type { OauthAuthorizationPublicFields } from './oauth-authorization.fields'

export type OauthAuthorizationDTO =
  Resolved<DTO<typeof OauthAuthorizationPublicFields>, OauthAuthorizationReferences>
export type OauthAuthorizationReferences = { clientId: ApplicationClientDTO, userId: UserDTO }

export type OauthAuthorizationDiscoveryOutput = {
  issuer: string,
  authorization_endpoint: string,
  token_endpoint: string,
  jwks_uri: string,
  end_session_endpoint: string,
  [metadata: string]: unknown,
}

export const OauthAuthorizationAuthorizeInput = z.object({
  host: z.string(),
  cookies: z.record(z.string(), z.string()),
  query: z.record(z.string(), z.string()),
})
export type OauthAuthorizationAuthorizeInput = z.input<typeof OauthAuthorizationAuthorizeInput>
export type OauthAuthorizationAuthorizeOutput = { redirectTo: string }

export const OauthAuthorizationExchangeInput = z.object({
  host: z.string(),
  clientId: z.string(),
  clientSecret: z.string(),
  form: z.record(z.string(), z.string()),
})
export type OauthAuthorizationExchangeInput = z.input<typeof OauthAuthorizationExchangeInput>
export type OauthAuthorizationExchangeOutput = {
  access_token: string,
  token_type: 'Bearer',
  expires_in: number,
  id_token: string,
  scope: string,
}

export const OauthAuthorizationEndSessionInput = z.object({
  host: z.string(),
  query: z.record(z.string(), z.string()),
})
export type OauthAuthorizationEndSessionInput = z.input<typeof OauthAuthorizationEndSessionInput>
export type OauthAuthorizationEndSessionOutput = { applicationSlug: string, userId: string, redirectTo: string | null }

export const OauthAuthorizationUserInfoInput = z.object({
  host: z.string(),
  accessToken: z.string(),
})
export type OauthAuthorizationUserInfoInput = z.input<typeof OauthAuthorizationUserInfoInput>
export type OauthAuthorizationUserInfoOutput = { sub: string, [claim: string]: unknown }

export const OauthAuthorizationSendLogoutInput = z.object({
  userId: OauthAuthorizationFields.shape.userId,
  signedInUntil: z.string(),
})
export type OauthAuthorizationSendLogoutInput = z.input<typeof OauthAuthorizationSendLogoutInput>
