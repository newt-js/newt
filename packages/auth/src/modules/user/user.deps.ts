import type { Application_Module } from '../application'
import type { UserSignUp_Module }  from '../user-sign-up'

export type User_Deps = {
  application: Application_Module
  userSignUp: UserSignUp_Module
}
