import type { Application_Module }    from '../application'
import type { User_Module }           from '../user'
import type { UserCredential_Module } from '../user-credential'

export type SignInAttempt_Deps = {
  application: Application_Module
  user: User_Module
  userCredential: UserCredential_Module
}
