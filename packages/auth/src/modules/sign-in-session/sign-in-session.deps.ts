import type { Application_Module }    from '../application'
import type { SignInAttempt_Module }  from '../sign-in-attempt'
import type { User_Module }           from '../user'
import type { UserCredential_Module } from '../user-credential'

export type SignInSession_Deps = {
  signInAttempt: SignInAttempt_Module
  application: Application_Module
  user: User_Module
  userCredential: UserCredential_Module
}
