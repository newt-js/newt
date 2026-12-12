import type { DTO }                  from '@newt-js/core'
import type { Resolved }             from '@newt-js/core'
import { z }                         from 'zod'
// --------------------------------------------------------
import type { ApplicationClientDTO } from '../application-client'
import type { UserDTO }              from '../user'
import { ApplicationClientId }       from './value-objects/application-client-id'
import { OauthAuthorizationId }      from './value-objects/oauth-authorization-id'
import { UserId }                    from './value-objects/user-id'

/** What someone signed in allowed a client: its code is only ever kept hashed, and is exchanged once. */
export const OauthAuthorizationSchema = z.object({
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

/** What an authorization shows: never its code's hash. */
export const OauthAuthorizationPublicSchema = OauthAuthorizationSchema.omit({ codeHash: true })

/**
 * A request to /authorize, as it came: the host says the application, the cookie of its session says who is signed in,
 * and the query is checked here, never trusted before.
 */
export const OauthAuthorizationAuthorizeSchema = z.object({
  host: z.string(),
  cookies: z.record(z.string(), z.string()),
  query: z.record(z.string(), z.string()),
})

/** A request to the token endpoint: the host says the application, the client says who it is, the form what it wants. */
export const OauthAuthorizationExchangeSchema = z.object({
  host: z.string(),
  clientId: z.string(),
  clientSecret: z.string(),
  form: z.record(z.string(), z.string()),
})

/** What the token endpoint answers: tokens to use and throw away, so no refresh token. */
export type OauthTokensDTO = {
  access_token: string,
  token_type: 'Bearer',
  expires_in: number,
  id_token: string,
  scope: string,
}

/** A request to end_session, as it came: the host says the application, the query where to go back. */
export const OauthAuthorizationEndSessionSchema = z.object({
  host: z.string(),
  query: z.record(z.string(), z.string()),
})

/** Whose session to end, in which application, and where to send the browser then: a registered address, or nowhere. */
export type OauthEndSessionDTO = { applicationSlug: string, userId: string, redirectTo: string | null }

/** A request to UserInfo: the host says the application, the bearer access token who asks. */
export const OauthAuthorizationUserInfoSchema = z.object({
  host: z.string(),
  accessToken: z.string(),
})

/** Whom to tell the clients of its application that is signed out: of what it signed in to until a moment. */
export const OauthAuthorizationSendLogoutSchema = z.object({
  userId: UserId.schema(),
  signedInUntil: z.string(),
})

/** What UserInfo answers: the user's id, and what the token's scopes let it know. */
export type OauthUserInfoDTO = { sub: string, [claim: string]: unknown }

/** Where /authorize sends the browser: back to the client with a code or an error, or to sign in first. */
export type OauthAuthorizationRedirectDTO = { redirectTo: string }

/** What an OpenID client reads to talk to an application: its own issuer, and where each endpoint is. */
export type OauthDiscoveryDTO = {
  issuer: string,
  authorization_endpoint: string,
  token_endpoint: string,
  jwks_uri: string,
  end_session_endpoint: string,
  [metadata: string]: unknown,
}

/** The client and the user an authorization is of, shown whole in its DTO. */
export type OauthAuthorizationReferences = { clientId: ApplicationClientDTO, userId: UserDTO }

export type OauthAuthorizationFields = DTO<typeof OauthAuthorizationSchema>
export type OauthAuthorizationDTO =
  Resolved<DTO<typeof OauthAuthorizationPublicSchema>, OauthAuthorizationReferences>
export type OauthAuthorizationExchangeDTO = z.input<typeof OauthAuthorizationExchangeSchema>
export type OauthAuthorizationEndSessionDTO = z.input<typeof OauthAuthorizationEndSessionSchema>
export type OauthAuthorizationSendLogoutDTO = z.input<typeof OauthAuthorizationSendLogoutSchema>
export type OauthAuthorizationUserInfoDTO = z.input<typeof OauthAuthorizationUserInfoSchema>
export type OauthAuthorizationAuthorizeDTO = z.input<typeof OauthAuthorizationAuthorizeSchema>
