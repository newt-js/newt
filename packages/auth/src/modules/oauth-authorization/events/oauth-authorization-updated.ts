import { defineEvent }                    from '@newt-js/core'
// --------------------------------------------------------
import { OauthAuthorizationPublicSchema } from '../oauth-authorization.schema'

/** Any change of it, whatever it was: who wants to know of every change listens to this one. */
export const OauthAuthorization_Updated = defineEvent(
  'oauthAuthorization.updated',
  OauthAuthorizationPublicSchema,
)
