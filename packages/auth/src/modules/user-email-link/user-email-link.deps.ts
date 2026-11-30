import type { Application_Module }       from '../application'
import type { User_Module }              from '../user'
import type { UserPasswordReset_Module } from '../user-password-reset'
import type { UserSignUp_Module }        from '../user-sign-up'

export type UserEmailLink_Deps = {
  application: Application_Module
  user: User_Module
  userPasswordReset: UserPasswordReset_Module
  userSignUp: UserSignUp_Module
}
