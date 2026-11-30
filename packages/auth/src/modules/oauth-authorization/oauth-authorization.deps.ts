import type { Application_Module }       from '../application'
import type { ApplicationClient_Module } from '../application-client'
import type { OauthSigningKey_Module }   from '../oauth-signing-key'
import type { SignInSession_Module }     from '../sign-in-session'
import type { User_Module }              from '../user'
import type { UserCredential_Module }    from '../user-credential'

export type OauthAuthorization_Deps = {
  application: Application_Module
  applicationClient: ApplicationClient_Module
  oauthSigningKey: OauthSigningKey_Module
  signInSession: SignInSession_Module
  user: User_Module
  userCredential: UserCredential_Module
}
